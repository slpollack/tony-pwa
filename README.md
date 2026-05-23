# Tony PWA - Wendler 5/3/1 Workout Tracker

A Progressive Web App (PWA) for tracking Wendler 5/3/1 workouts with automatic Airtable synchronization.

## Features

- **Wendler 5/3/1 Program**: Complete implementation of the popular powerlifting program
- **Progressive Web App**: Install on mobile devices, works offline
- **Airtable Sync**: Automatic backup and sync of all workout data
- **Smart Plate Calculator**: Automatically calculates plate combinations
- **Training Max Management**: Track and adjust training maxes over time
- **Accessory Work**: Log additional exercises and conditioning
- **Coach Tony**: AI-powered workout analysis and insights

## Quick Start

### 1. Setup
```bash
npm install
npm run dev
```

### 2. Configure Airtable Sync
1. Go to Settings in the app
2. Enter your Airtable Base ID: `appPhgoMA37G7JlJq`
3. Enter your Airtable Personal Access Token (PAT)
4. Test the connection
5. Optionally pull existing data from Airtable

### 3. Start Training
1. Set your current training maxes
2. Configure your position (cycle, week, day)
3. Complete workouts - they'll auto-sync to Airtable

## Development

Built with:
- **React 19** + **TypeScript**
- **Vite** for fast development and building  
- **Zustand** for state management
- **Workbox** for PWA capabilities

### Project Structure
```
src/
├── components/          # React components for each view
├── lib/                # Core logic and utilities
│   ├── wendler.ts      # 5/3/1 program logic
│   ├── airtable.ts     # Sync functionality
│   └── plateMath.ts    # Plate calculation
└── store/              # Zustand store
```

## Airtable Integration

The app syncs to Airtable base `appPhgoMA37G7JlJq` with these tables:
- **Workouts** (`tblQHRYn2pE4MUVfU`): Main workout data
- **Other Sessions** (`tblhh7yva1OjxdKS5`): Conditioning, TKD, etc.
- **TM History** (`tblaAmF5zricsRddG`): Training max changes
- **Accessories** (`tblO3HPKJM6eW7MVC`): Accessory exercise templates
- **Settings** (`tblnm6TinGYfDjMw4`): App configuration

### Setting up Airtable PAT

1. Go to https://airtable.com/account
2. Navigate to "Developer hub" > "Personal access tokens"
3. Create a new token with permissions for the base
4. Copy the token and enter it in app settings

## Deployment

Deployed on Vercel at: [Coming Soon]

```bash
npm run build
vercel deploy
```

## Troubleshooting

### Sync Issues
If workouts aren't syncing to Airtable:
1. Check if PAT is configured in Settings
2. Test Airtable connection in Settings
3. Check browser console for error messages
4. See `SYNC_DEBUG_REPORT.md` for detailed debugging

### Data Recovery
If you lose local data:
1. Use "Pull from Airtable" in Settings
2. Or import from JSON backup

## License

Private project - All rights reserved