# ⚽ PredictSphere — Football Predictions & UCT Games on Unicity

> **Unicity Builder Program Submission**
> Track: **Games + Gaming**
> Type: **Agentic** — on-chain settlement via Sphere SDK
> Network: **testnet2**

## 🌐 Live Demo
👉 **https://predictsphere.vercel.app** *(deploying)*

## 🎮 What is PredictSphere?

PredictSphere is a gaming platform built on the Unicity Sphere SDK where users stake UCT tokens on football match predictions and play provably fair casino games. All stakes and payouts settle via Sphere payments on testnet2.

## 🎯 Features

### ⚽ Football Predictions
- Real Premier League, La Liga, Bundesliga, Serie A matches
- Pick Home Win / Draw / Away Win
- Optional score prediction for bonus XP
- UCT stakes locked until match settles
- Auto-settlement after match result

### ✈️ Aviator
- Classic crash game — multiplier climbs from 1x
- Set your cashout target before launching
- Provably fair crash point (house edge 5%)
- Instant UCT payout via Sphere SDK

### 🎲 Dice
- Pick a target number (2-98)
- Go Over or Under
- Win odds calculated from probability
- Instant settlement in UCT

### 🏆 Leaderboard
- Live rankings by UCT won
- All-time stats per player

## 🔧 Sphere SDK Usage

```javascript
// Connect wallet
const { client } = await autoConnect({
  dapp: { name: 'PredictSphere', url: 'https://predictsphere.vercel.app' },
  permissions: ['identity', 'payments'],
  network: SPHERE_NETWORKS.testnet2,
});

// Stake UCT on prediction
await client.payments.send({
  to: HOUSE_ADDR,
  amount: String(stake * 1_000_000),
  memo: `PredictSphere: ${matchId} ${pick}`,
});

// Payout to winner
await client.payments.send({
  to: winnerAddr,
  amount: String(payout * 1_000_000),
  memo: `PredictSphere win: ${matchId}`,
});
```

## 🚀 Run Locally

```bash
git clone https://github.com/Kaypoops/predictsphere.git
cd predictsphere
npm install
# Add .env (copy .env.example)
# Run schema.sql in Supabase SQL Editor
node server.js
```

Open **http://localhost:3003**

## 🏗️ Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Vanilla HTML/CSS/JS |
| Backend | Node.js + Express |
| Database | Supabase (Postgres) |
| Payments | Sphere SDK v0.10.3 |
| Hosting | Railway + Vercel |
| Network | Unicity testnet2 |

## 📬 Submission Info

- **Track:** Games + Gaming
- **Network:** testnet2
- **Agentic:** Yes (auto-settlement)
- **SDK:** @unicitylabs/sphere-sdk@0.10.3
- **GitHub:** https://github.com/Kaypoops/predictsphere
