# FTP Monitor Dashboard

A real-time FTP file system monitoring dashboard built with Next.js, Socket.IO, and TypeScript.

## Architecture Overview
┌─────────────────┐     ┌──────────────────────────────────────┐
│   FTP Server    │────▶│         Next.js App (server.js)       │
│ (fauria/vsftpd) │     │  ┌────────────┐  ┌────────────────┐  │
└─────────────────┘     │  │ FTP Client │  │ Polling Service│  │
│  │  Manager   │  │  (diffing +    │  │
│  └────────────┘  │  broadcast)    │  │
│  ┌────────────────────────────┐   │  │
│  │     Socket.IO Server       │   │  │
│  └────────────────────────────┘  │  │
│  ┌────────────────────────────┐   │  │
│  │     Next.js API Routes     │   │  │
│  └────────────────────────────┘   │  │
└──────────────────────────────────────┘
│ WebSocket
┌────────────────▼─────────────────────┐
│          React Dashboard              │
│  ┌──────────┐ ┌──────┐ ┌──────────┐ │
│  │File Tree │ │Feed  │ │ Preview  │ │
│  └──────────┘ └──────┘ └──────────┘ │
└──────────────────────────────────────┘

## Setup Instructions

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local dev)

### Quick Start

1. Clone the repository
2. Copy `.env.example` to `.env` and adjust values if needed:
```bash
   cp .env.example .env
```
3. Start the entire stack:
```bash
   docker-compose up --build
```
4. Open [http://localhost:3000](http://localhost:3000)

### Local Development

```bash
npm install
npm run dev
```

### Running Tests

```bash
npm test
```

### Adding Test Files

```bash
# Files placed here are available via FTP
echo "Hello World" > ftp-data/test.txt
mkdir -p ftp-data/docs
echo '{"key":"value"}' > ftp-data/docs/data.json
```

## Design Decisions

- **Custom server.js**: Socket.IO requires attaching to the raw HTTP server, so a custom Next.js server is used instead of the built-in one.
- **In-memory snapshot**: The latest file snapshot is stored in `global.__ftpState` to be accessible from both the custom server and Next.js API routes.
- **Pure diff function**: `diffSnapshots` is a pure function with no side effects, making it trivially testable.
- **Polling with setTimeout**: Uses `setTimeout` (not `setInterval`) so the next poll only starts after the current one finishes, preventing overlapping FTP connections.
- **FTP connection reuse**: The `FtpClientManager` reuses a single connection and reconnects automatically on failure.

## Setup & Run Instructions
# 1. Clone / create the project directory
mkdir ftp-monitor && cd ftp-monitor

# 2. Copy env file
cp .env.example .env

# 3. Create the ftp-data directory
mkdir -p ftp-data
touch ftp-data/.gitkeep

# 4. Build and start everything
docker-compose up --build

# 5. Add a test file
echo "Hello FTP Monitor!" > ftp-data/hello.txt

# 6. Run unit tests (locally)
npm install
npm test

## Key Design Points
ConcernSolutionWebSocket + Next.jsCustom server.js attaches Socket.IO to the same HTTP serverShared stateglobal.__ftpState holds snapshot, IO instance, timer, and FTP statusChange detectionPure diffSnapshots() function — path-keyed Map lookups, O(n)FTP resilienceensureConnected() recreates client on every poll if closedPolling intervalsetTimeout chain (not setInterval) prevents overlapping FTP calls
Test coverage6 Jest test cases covering all diff scenariosUI data-test-idsBase64-encoded paths on every file tree item and activity entry