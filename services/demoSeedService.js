const User = require("../models/User");
const Project = require("../models/Project");
const ProjectMembership = require("../models/ProjectMembership");
const RepositoryFile = require("../models/RepositoryFile");
const Task = require("../models/Task");
const Issue = require("../models/Issue");
const Commit = require("../models/Commit");
const Activity = require("../models/Activity");
const Notification = require("../models/Notification");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { getOrCreateDefaultBranch } = require("./branchService");

const ensureSampleTeammate = async ({ name, username, email, avatarColor, bio, skills }) => {
  let teammate = await User.findOne({ email });
  if (!teammate) {
    teammate = await User.create({
      name,
      username,
      email,
      password: "DemoUser@2026",
      avatarColor,
      bio,
      skills,
      isOnline: true,
    });
  }
  return teammate;
};

const ensureMembership = async (projectId, userId, role) => {
  const exists = await ProjectMembership.exists({ project: projectId, user: userId });
  if (!exists) {
    await ProjectMembership.create({ project: projectId, user: userId, role });
  }
};

/**
 * Seed sample teammates, projects, files, commits, tasks, issues, DMs,
 * activity, and notifications across the entire website for the demo user.
 */
const seedDemoWorkspace = async (user) => {
  const priya = await ensureSampleTeammate({
    name: "Priya Sharma",
    username: "priya",
    email: "priya@colabz.dev",
    avatarColor: "#8b5cf6",
    bio: "Full-stack maintainer & real-time systems architect",
    skills: ["React", "TypeScript", "Socket.IO"],
  });

  const marcus = await ensureSampleTeammate({
    name: "Marcus Chen",
    username: "marcus",
    email: "marcus@colabz.dev",
    avatarColor: "#f97316",
    bio: "Backend & API engineer",
    skills: ["Node.js", "MongoDB", "Docker"],
  });

  const elena = await ensureSampleTeammate({
    name: "Elena Rossi",
    username: "elena",
    email: "elena@colabz.dev",
    avatarColor: "#ec4899",
    bio: "Product designer & frontend developer",
    skills: ["UI/UX", "CSS", "Figma"],
  });

  // 1. Primary sample project: Colabz Starter
  let project = await Project.findOne({ owner: user._id, name: "colabz-starter" });
  if (!project) {
    project = await Project.create({
      name: "colabz-starter",
      displayName: "Colabz Starter",
      slug: `colabz-starter-${user._id.toString().slice(-4)}`,
      description:
        "Sample collaborative workspace with repository files, task board, issue threads, and team chat.",
      visibility: "PUBLIC",
      language: "JavaScript",
      techStack: ["React", "Node.js", "MongoDB"],
      owner: user._id,
      defaultBranch: "main",
    });
  }

  await ensureMembership(project._id, user._id, "OWNER");
  await ensureMembership(project._id, priya._id, "ADMIN");
  await ensureMembership(project._id, marcus._id, "DEVELOPER");

  const branch = await getOrCreateDefaultBranch(project._id, user._id);

  const starterFiles = [
    {
      name: "README.md",
      path: "README.md",
      type: "FILE",
      language: "markdown",
      content:
        "# Colabz Starter\n\nWelcome to your collaborative workspace! Explore the Code, Tasks, Issues, and Chat tabs.\n",
      size: 102,
      lastCommitMessage: "Initial commit",
    },
    {
      name: "src",
      path: "src",
      type: "FOLDER",
      language: "text",
      content: "",
      size: 0,
      lastCommitMessage: "Add src folder",
    },
    {
      name: "index.js",
      path: "src/index.js",
      type: "FILE",
      language: "javascript",
      content:
        "export function greet(name = 'Colabz') {\n  return `Hello, ${name}!`;\n}\n",
      size: 72,
      lastCommitMessage: "Add starter module",
    },
  ];

  for (const file of starterFiles) {
    await RepositoryFile.findOneAndUpdate(
      { project: project._id, branch: branch._id, path: file.path },
      {
        $setOnInsert: {
          ...file,
          project: project._id,
          branch: branch._id,
          createdBy: user._id,
          updatedBy: user._id,
        },
      },
      { upsert: true, new: true }
    );
  }

  if ((await Commit.countDocuments({ project: project._id })) === 0) {
    await Commit.create([
      {
        project: project._id,
        branch: branch._id,
        message: "Initial commit: initialize Colabz Starter repository",
        author: user._id,
        authorName: user.name,
        authorInitials: "DD",
      },
      {
        project: project._id,
        branch: branch._id,
        message: "feat: add src/index.js greeting helper",
        author: priya._id,
        authorName: priya.name,
        authorInitials: "PS",
      },
    ]);
  }

  if ((await Task.countDocuments({ project: project._id })) === 0) {
    await Task.create([
      {
        project: project._id,
        identifier: "CLB-1",
        sequenceNumber: 1,
        title: "Explore repository files and branches",
        description: "Open README.md and src/index.js from the Repository tab.",
        status: "TODO",
        priority: "Medium",
        assignee: user._id,
        assigneeInfo: { name: user.name, initials: "DD", role: "Owner" },
        reporter: priya._id,
        labels: ["Onboarding"],
      },
      {
        project: project._id,
        identifier: "CLB-2",
        sequenceNumber: 2,
        title: "Test real-time project chat",
        description: "Post a message in #general and try reactions or replies.",
        status: "IN_PROGRESS",
        priority: "High",
        assignee: priya._id,
        assigneeInfo: { name: priya.name, initials: "PS", role: "Maintainer" },
        reporter: user._id,
        labels: ["Chat"],
      },
      {
        project: project._id,
        identifier: "CLB-3",
        sequenceNumber: 3,
        title: "Set up demo workspace",
        description: "Demo account and starter project initialized.",
        status: "DONE",
        priority: "Low",
        assignee: marcus._id,
        assigneeInfo: { name: marcus.name, initials: "MC", role: "Developer" },
        reporter: user._id,
        labels: ["Setup"],
      },
    ]);
  }

  if ((await Issue.countDocuments({ project: project._id })) === 0) {
    await Issue.create([
      {
        project: project._id,
        number: 1,
        title: "Welcome: Try creating a branch or editing a file",
        description:
          "Use the Repository tab to create files, edit code, and commit changes directly to a branch.",
        status: "Open",
        priority: "Medium",
        assignee: user._id,
        assigneeInfo: { name: user.name, initials: "DD", role: "Owner" },
        reporter: priya._id,
        author: priya.name,
        authorInitials: "PS",
      },
      {
        project: project._id,
        number: 2,
        title: "Invite teammates to collaborate",
        description:
          "Open the Members tab to invite collaborators and assign roles.",
        status: "Open",
        priority: "Low",
        reporter: marcus._id,
        author: marcus.name,
        authorInitials: "MC",
      },
    ]);
  }

  // Channel conversation + multi-user messages
  let channel = await Conversation.findOne({ project: project._id, type: "channel", name: "general" });
  if (!channel) {
    channel = await Conversation.create({
      project: project._id,
      type: "channel",
      name: "general",
      description: "General team discussion for Colabz Starter",
      participants: [user._id, priya._id, marcus._id],
      createdBy: user._id,
      lastMessageContent: "Hey! Ready to review the new starter repo?",
    });

    const msg1 = await Message.create({
      project: project._id,
      conversation: channel._id,
      sender: priya._id,
      content: "Hey! I pushed src/index.js to main. Take a look whenever you're ready.",
    });
    const msg2 = await Message.create({
      project: project._id,
      conversation: channel._id,
      sender: marcus._id,
      content: "Awesome, socket rooms and task board are wired up too!",
    });

    channel.lastMessage = msg2._id;
    channel.lastMessageContent = msg2.content;
    channel.lastMessageAt = msg2.createdAt || msg1.createdAt;
    await channel.save();
  }

  // Direct message conversation for Inbox & DMs
  const sortedIds = [user._id.toString(), priya._id.toString()].sort();
  const dmKey = `${sortedIds[0]}_${sortedIds[1]}`;
  const existingDm = await Conversation.findOne({ project: project._id, participantKey: dmKey });
  if (!existingDm) {
    const dm = await Conversation.create({
      project: project._id,
      type: "direct",
      participants: [user._id, priya._id],
      participantKey: dmKey,
      createdBy: priya._id,
      lastMessageContent: "Welcome to Colabz! Ping me here anytime for code reviews.",
    });
    const dmMsg = await Message.create({
      project: project._id,
      conversation: dm._id,
      sender: priya._id,
      content: "Welcome to Colabz! Ping me here anytime for code reviews.",
    });
    dm.lastMessage = dmMsg._id;
    dm.lastMessageAt = dmMsg.createdAt;
    await dm.save();
  }

  // Activity feed entries
  if ((await Activity.countDocuments({ project: project._id })) === 0) {
    await Activity.create([
      {
        project: project._id,
        actor: user._id,
        type: "PROJECT_CREATED",
        entityType: "PROJECT",
        entityId: project._id,
        message: `${user.name} created project Colabz Starter`,
      },
      {
        project: project._id,
        actor: priya._id,
        type: "COMMIT_CREATED",
        entityType: "REPOSITORY",
        message: `${priya.name} committed feat: add src/index.js greeting helper`,
      },
      {
        project: project._id,
        actor: marcus._id,
        type: "TASK_COMPLETED",
        entityType: "TASK",
        message: `${marcus.name} completed CLB-3: Set up demo workspace`,
      },
    ]);
  }

  // Notifications for the demo user
  if ((await Notification.countDocuments({ recipient: user._id })) === 0) {
    await Notification.create([
      {
        recipient: user._id,
        actor: priya._id,
        project: project._id,
        type: "CHAT_MESSAGE",
        title: "New message from Priya Sharma",
        message: "Welcome to Colabz! Ping me here anytime for code reviews.",
        link: "/app/inbox",
      },
      {
        recipient: user._id,
        actor: priya._id,
        project: project._id,
        type: "TASK_ASSIGNED",
        title: "Task assigned: CLB-1",
        message: "Explore repository files and branches",
        link: `/app/projects/${project._id}/tasks`,
      },
      {
        recipient: user._id,
        actor: marcus._id,
        project: project._id,
        type: "REPOSITORY_COMMIT",
        title: "New commit on main",
        message: "feat: add src/index.js greeting helper",
        link: `/app/projects/${project._id}/commits`,
      },
    ]);
  }

  // 2. Second sample project: API Gateway
  let apiProject = await Project.findOne({ owner: user._id, name: "api-gateway" });
  if (!apiProject) {
    apiProject = await Project.create({
      name: "api-gateway",
      displayName: "API Gateway",
      slug: `api-gateway-${user._id.toString().slice(-4)}`,
      description: "Microservice routing, rate limiting, and WebSocket proxy.",
      visibility: "PRIVATE",
      language: "TypeScript",
      techStack: ["Node.js", "Express", "Socket.IO"],
      owner: user._id,
      defaultBranch: "main",
    });
    await ensureMembership(apiProject._id, user._id, "OWNER");
    await ensureMembership(apiProject._id, priya._id, "ADMIN");
    await ensureMembership(apiProject._id, elena._id, "DESIGNER");
    await getOrCreateDefaultBranch(apiProject._id, user._id);
  }

  return project;
};

module.exports = { seedDemoWorkspace };
