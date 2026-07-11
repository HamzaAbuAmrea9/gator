import { setUser, readConfig } from "./config.js";
import {
  getUserByName,
  createUser,
  deleteAllUsers,
  getUsers,
} from "./lib/db/queries/users.js";
import { createFeed, getFeeds, getFeedByUrl, markFeedFetched, getNextFeedToFetch } from "./lib/db/queries/feeds.js";
import { createFeedFollow, getFeedFollowsForUser, deleteFeedFollow } from "./lib/db/queries/feed_follows.js";
import { createPost, getPostsForUser } from "./lib/db/queries/posts.js";
import { type Feed, type User } from "./lib/db/schema.js";
import { fetchFeed } from "./rss.js";

export type CommandHandler = (
  cmdName: string,
  ...args: string[]
) => Promise<void>;

export type CommandsRegistry = {
  [key: string]: CommandHandler;
};

export type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

export function middlewareLoggedIn(
  handler: UserCommandHandler
): CommandHandler {
  return async (cmdName: string, ...args: string[]) => {
    const cfg = readConfig();
    const user = await getUserByName(cfg.currentUserName);
    if (!user) {
      throw new Error("user not found");
    }
    await handler(cmdName, user, ...args);
  };
}

export async function handlerLogin(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("a username is required");
  }
  const user = await getUserByName(args[0]);
  if (!user) {
    throw new Error("user not found");
  }
  setUser(args[0]);
  console.log(`user has been set to ${args[0]}`);
}

export async function handlerRegister(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("a username is required");
  }
  const existing = await getUserByName(args[0]);
  if (existing) {
    throw new Error("user already exists");
  }
  const user = await createUser(args[0]);
  setUser(args[0]);
  console.log(`user created:`, user);
}

export async function handlerReset(): Promise<void> {
  await deleteAllUsers();
  console.log("database reset successfully");
}

export async function handlerUsers(): Promise<void> {
  const cfg = readConfig();
  const allUsers = await getUsers();
  for (const user of allUsers) {
    const current = user.name === cfg.currentUserName ? " (current)" : "";
    console.log(`* ${user.name}${current}`);
  }
}

function parseDuration(durationStr: string): number {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if (!match) {
    throw new Error("invalid duration format");
  }
  const value = parseInt(match[1]);
  const unit = match[2];
  switch (unit) {
    case "ms": return value;
    case "s": return value * 1000;
    case "m": return value * 60 * 1000;
    case "h": return value * 60 * 60 * 1000;
    default: throw new Error("invalid duration unit");
  }
}

export async function scrapeFeeds(): Promise<void> {
  const feed = await getNextFeedToFetch();
  if (!feed) {
    return;
  }
  console.log(`Fetching feed: ${feed.name}`);
  const parsed = await fetchFeed(feed.url);
  await markFeedFetched(feed.id);
  for (const item of parsed.channel.item) {
    const publishedAt = item.pubDate ? new Date(item.pubDate) : null;
    const post = await createPost(
      item.title,
      item.link,
      item.description,
      publishedAt,
      feed.id
    );
    if (post) {
      console.log(`Saved post: ${post.title}`);
    }
  }
}

export async function handlerAgg(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("time_between_reqs is required");
  }
  const timeBetweenRequests = parseDuration(args[0]);
  console.log(`Collecting feeds every ${args[0]}`);

  scrapeFeeds().catch((err) => console.error(err));

  const interval = setInterval(() => {
    scrapeFeeds().catch((err) => console.error(err));
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

function printFeed(feed: Feed, user: User): void {
  console.log(`Feed: ${feed.name}`);
  console.log(`URL: ${feed.url}`);
  console.log(`User: ${user.name}`);
}

export async function handlerAddFeed(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length < 2) {
    throw new Error("name and url are required");
  }
  const feed = await createFeed(args[0], args[1], user.id);
  await createFeedFollow(user.id, feed.id);
  printFeed(feed, user);
}

export async function handlerFeeds(): Promise<void> {
  const allFeeds = await getFeeds();
  for (const feed of allFeeds) {
    console.log(`${feed.name}: ${feed.url} (created by ${feed.userName})`);
  }
}

export async function handlerFollow(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("a url is required");
  }
  const feed = await getFeedByUrl(args[0]);
  if (!feed) {
    throw new Error("feed not found");
  }
  const follow = await createFeedFollow(user.id, feed.id);
  console.log(`Feed: ${follow.feedName}`);
  console.log(`User: ${follow.userName}`);
}

export async function handlerFollowing(
  cmdName: string,
  user: User
): Promise<void> {
  const follows = await getFeedFollowsForUser(user.id);
  for (const follow of follows) {
    console.log(follow.feedName);
  }
}

export async function handlerUnfollow(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("a url is required");
  }
  await deleteFeedFollow(user.id, args[0]);
  console.log(`unfollowed feed: ${args[0]}`);
}

export async function handlerBrowse(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  const limit = args.length > 0 ? parseInt(args[0]) : 2;
  const userPosts = await getPostsForUser(user.id, limit);
  for (const post of userPosts) {
    console.log(`--- ${post.feedName} ---`);
    console.log(`Title: ${post.title}`);
    console.log(`URL: ${post.url}`);
    if (post.description) {
      console.log(`Description: ${post.description}`);
    }
    if (post.publishedAt) {
      console.log(`Published: ${post.publishedAt.toLocaleString()}`);
    }
    console.log();
  }
}

export function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
): void {
  registry[cmdName] = handler;
}

export async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`unknown command: ${cmdName}`);
  }
  await handler(cmdName, ...args);
}
