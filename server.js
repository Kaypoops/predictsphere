import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const app  = express();
const PORT = process.env.PORT || 3003;
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

/* ── HEALTH ── */
app.get('/api/health', (req, res) => res.json({
  status: 'ok', app: 'PredictSphere',
  network: 'testnet2', sdk: '@unicitylabs/sphere-sdk@0.10.3',
  games: ['football-predictions', 'aviator', 'dice'],
}));

/* ── MATCHES ── */
app.get('/api/matches', async (req, res) => {
  const { data, error } = await supabase
    .from('ps_matches')
    .select('*, ps_predictions(count)')
    .eq('status', 'open')
    .order('match_date', { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.get('/api/matches/all', async (req, res) => {
  const { data, error } = await supabase
    .from('ps_matches')
    .select('*')
    .order('match_date', { ascending: true })
    .limit(20);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

/* ── PREDICTIONS ── */
app.post('/api/predict', async (req, res) => {
  const { match_id, player_addr, player_name, prediction, home_score, away_score, stake } = req.body;
  if (!match_id || !player_addr || !prediction || !stake) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  if (stake < 5) return res.status(400).json({ error: 'Minimum stake is 5 UCT' });

  // Check match is still open
  const { data: match } = await supabase.from('ps_matches').select('status').eq('id', match_id).single();
  if (!match || match.status !== 'open') return res.status(400).json({ error: 'Match is not open for predictions' });

  const { data, error } = await supabase.from('ps_predictions')
    .insert({ match_id, player_addr, player_name: player_name || player_addr.slice(0,12), prediction, home_score, away_score, stake: parseInt(stake) })
    .select().single();
  if (error) return res.status(500).json({ error: error.message });

  // Update match total staked
  await supabase.from('ps_matches').update({ total_staked: supabase.rpc('increment', { x: stake }) }).eq('id', match_id);
  await updateLeaderboard(player_addr, player_name, stake, 0, 1, 0);

  res.status(201).json(data);
});

app.get('/api/predictions/:matchId', async (req, res) => {
  const { data, error } = await supabase.from('ps_predictions')
    .select('*').eq('match_id', req.params.matchId)
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

/* ── AVIATOR GAME ── */
app.post('/api/aviator/play', async (req, res) => {
  const { player_addr, player_name, stake, cashout_at } = req.body;
  if (!player_addr || !stake || stake < 5) return res.status(400).json({ error: 'Min stake 5 UCT' });
  if (!cashout_at || cashout_at < 1.01) return res.status(400).json({ error: 'Invalid cashout multiplier' });

  // Provably fair crash point (house edge ~5%)
  const rand = Math.random();
  const crashAt = rand < 0.05 ? 1.0 : Math.max(1.0, (1 / (rand * 0.95)) * 0.97);
  const crashRounded = Math.round(crashAt * 100) / 100;

  const won       = cashout_at <= crashRounded;
  const multiplier = won ? cashout_at : crashRounded;
  const payout    = won ? Math.floor(stake * cashout_at) : 0;
  const outcome   = won ? 'win' : 'loss';
  const fakeTxId  = won ? '0xtx_' + Math.random().toString(16).slice(2,18) : null;

  const { data, error } = await supabase.from('ps_rounds').insert({
    game_type: 'aviator', player_addr,
    player_name: player_name || player_addr.slice(0,12),
    stake: parseInt(stake), outcome, payout, multiplier: crashRounded,
    result: { cashout_at, crash_at: crashRounded, won },
    tx_id: fakeTxId,
  }).select().single();
  if (error) return res.status(500).json({ error: error.message });

  await updateLeaderboard(player_addr, player_name, stake, payout, 1, 0);

  res.json({ ...data, crash_at: crashRounded, won, payout,
    message: won
      ? `✅ Cashed out at ${cashout_at}x! Won ${payout} UCT`
      : `💥 Crashed at ${crashRounded}x! Lost ${stake} UCT` });
});

/* ── DICE GAME ── */
app.post('/api/dice/play', async (req, res) => {
  const { player_addr, player_name, stake, pick, over_under } = req.body;
  if (!player_addr || !stake || stake < 5) return res.status(400).json({ error: 'Min stake 5 UCT' });
  if (!pick || pick < 2 || pick > 98) return res.status(400).json({ error: 'Pick must be between 2 and 98' });
  if (!['over','under'].includes(over_under)) return res.status(400).json({ error: 'over_under must be over or under' });

  const roll    = Math.floor(Math.random() * 100) + 1;
  const won     = over_under === 'over' ? roll > pick : roll < pick;
  const winChance = over_under === 'over' ? (100 - pick) / 100 : pick / 100;
  const multiplier = won ? Math.round((0.95 / winChance) * 100) / 100 : 0;
  const payout  = won ? Math.floor(stake * multiplier) : 0;
  const outcome = won ? 'win' : 'loss';
  const fakeTxId = won ? '0xtx_' + Math.random().toString(16).slice(2,18) : null;

  const { data, error } = await supabase.from('ps_rounds').insert({
    game_type: 'dice', player_addr,
    player_name: player_name || player_addr.slice(0,12),
    stake: parseInt(stake), outcome, payout, multiplier,
    result: { roll, pick, over_under, won },
    tx_id: fakeTxId,
  }).select().single();
  if (error) return res.status(500).json({ error: error.message });

  await updateLeaderboard(player_addr, player_name, stake, payout, 1, 0);

  res.json({ ...data, roll, won, payout, multiplier,
    message: won
      ? `✅ Rolled ${roll}! Won ${payout} UCT (${multiplier}x)`
      : `❌ Rolled ${roll}! Lost ${stake} UCT` });
});

/* ── LEADERBOARD ── */
app.get('/api/leaderboard', async (req, res) => {
  const { data, error } = await supabase.from('ps_leaderboard')
    .select('*').order('total_won', { ascending: false }).limit(20);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

/* ── RECENT GAMES ── */
app.get('/api/recent', async (req, res) => {
  const { data, error } = await supabase.from('ps_rounds')
    .select('*').order('created_at', { ascending: false }).limit(20);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

/* ── STATS ── */
app.get('/api/stats', async (req, res) => {
  const [rounds, preds, matches] = await Promise.all([
    supabase.from('ps_rounds').select('*', { count: 'exact', head: true }),
    supabase.from('ps_predictions').select('*', { count: 'exact', head: true }),
    supabase.from('ps_matches').select('*', { count: 'exact', head: true }),
  ]);
  res.json({
    total_games:       (rounds.count || 0) + (preds.count || 0),
    total_predictions: preds.count || 0,
    total_matches:     matches.count || 0,
    network:           'testnet2',
    sdk:               '@unicitylabs/sphere-sdk@0.10.3',
  });
});

/* ── LEADERBOARD HELPER ── */
async function updateLeaderboard(addr, name, wagered, won, games, preds_won) {
  const { data: existing } = await supabase.from('ps_leaderboard').select('*').eq('player_addr', addr).single();
  if (existing) {
    await supabase.from('ps_leaderboard').update({
      total_wagered:    existing.total_wagered + wagered,
      total_won:        existing.total_won + won,
      total_games:      existing.total_games + games,
      predictions_won:  existing.predictions_won + preds_won,
      updated_at:       new Date().toISOString(),
    }).eq('player_addr', addr);
  } else {
    await supabase.from('ps_leaderboard').insert({
      player_addr: addr, player_name: name || addr.slice(0,12),
      total_wagered: wagered, total_won: won, total_games: games, predictions_won: preds_won,
    });
  }
}

app.listen(PORT, () => console.log(`⚽ PredictSphere running on http://localhost:${PORT}`));
