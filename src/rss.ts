import { XMLParser } from "fast-xml-parser";

export type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
};

export type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

export async function fetchFeed(feedURL: string): Promise<RSSFeed> {
  const response = await fetch(feedURL, {
    headers: { "User-Agent": "gator" },
  });
  const xml = await response.text();

  const parser = new XMLParser({ processEntities: false });
  const parsed = parser.parse(xml);

  if (!parsed.rss?.channel) {
    throw new Error("invalid RSS feed: missing channel");
  }

  const channel = parsed.rss.channel;
  const title = channel.title ?? "";
  const link = channel.link ?? "";
  const description = channel.description ?? "";

  let items: RSSItem[] = [];

  if (channel.item) {
    const rawItems = Array.isArray(channel.item)
      ? channel.item
      : [channel.item];
    for (const raw of rawItems) {
      if (raw.title && raw.link && raw.description && raw.pubDate) {
        items.push({
          title: raw.title,
          link: raw.link,
          description: raw.description,
          pubDate: raw.pubDate,
        });
      }
    }
  }

  return {
    channel: {
      title,
      link,
      description,
      item: items,
    },
  };
}
