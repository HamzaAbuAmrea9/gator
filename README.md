# Gator

An RSS feed aggregator CLI built with TypeScript, PostgreSQL, and Drizzle ORM.

## Prerequisites

- [Node.js](https://nodejs.org/) v22+ (use [nvm](https://github.com/nvm-sh/nvm) to manage versions)
- [PostgreSQL](https://www.postgresql.org/) 18+
- npm

## Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone <repo-url> gator
   cd gator
   npm install
   ```

2. Create a PostgreSQL database:
   ```sql
   CREATE DATABASE gator;
   ```

3. Create a configuration file at `~/.gatorconfig.json`:
   ```json
   {
     "db_url": "postgres://postgres:postgres@localhost:5432/gator?sslmode=disable",
     "current_user_name": ""
   }
   ```
   Replace the connection string with your own PostgreSQL credentials.

4. Run the database migrations:
   ```bash
   npm run migrate
   ```

5. Build the project:
   ```bash
   npm run build
   ```

## Commands

All commands are run via:
```bash
npm run start <command> [args...]
```

### User Management

| Command | Description |
|---------|-------------|
| `register <name>` | Create a new user and log in |
| `login <name>` | Switch to an existing user |
| `users` | List all registered users |
| `reset` | Delete all users, feeds, and posts |

### Feeds

| Command | Description |
|---------|-------------|
| `addfeed <name> <url>` | Add an RSS feed and follow it |
| `feeds` | List all feeds in the database |
| `follow <url>` | Follow an existing feed |
| `following` | List feeds the current user follows |
| `unfollow <url>` | Unfollow a feed |

### Aggregation

| Command | Description |
|---------|-------------|
| `agg <duration>` | Continuously fetch feeds and save posts (e.g., `1s`, `1m`, `1h`) |

Leave `agg` running in a background terminal. It fetches feeds in a loop, saves new posts, and respects rate limits. Press `Ctrl+C` to stop.

### Browsing

| Command | Description |
|---------|-------------|
| `browse [limit]` | Show the latest posts from feeds you follow (default limit: 2) |

## Example

```bash
# Register and add a feed
npm run start register alice
npm run start addfeed "Hacker News" "https://hnrss.org/newest"

# Start the aggregator (run in a separate terminal)
npm run start agg 1m

# Browse your latest posts
npm run start browse 5
```

## Tech Stack

- **Runtime:** Node.js with TypeScript
- **Database:** PostgreSQL
- **ORM:** Drizzle ORM
- **RSS Parsing:** fast-xml-parser
