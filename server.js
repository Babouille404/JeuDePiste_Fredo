require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Trust proxy pour AlwaysData (nécessaire pour les cookies secure)
app.set('trust proxy', 1);

// Configuration de la base de données MySQL
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'paris_fantome',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Pool de connexions MySQL
let pool;

async function initPool() {
  try {
    pool = mysql.createPool(dbConfig);
    // Test de connexion
    const connection = await pool.getConnection();
    console.log('✓ Base de données MySQL connectée');
    connection.release();
  } catch (err) {
    console.error('Erreur connexion MySQL:', err);
    process.exit(1);
  }
}

// Fonctions utilitaires pour la base de données
async function dbRun(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return { lastID: result.insertId, changes: result.affectedRows };
}

async function dbGet(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows[0] || null;
}

async function dbAll(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

// Note: Les tables sont créées via le script database.sql dans phpMyAdmin
// Pas besoin de initDatabase() ni initDemoData() - tout est géré via phpMyAdmin

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'votre_secret_aleatoire_ici',
  resave: false,
  saveUninitialized: false,
  cookie: {
  secure: true,
  sameSite: 'lax',
  maxAge: 24 * 60 * 60 * 1000
}
}));

// Middleware d'authentification
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  next();
};

// Fonction de calcul de distance GPS (Haversine)
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Rayon de la Terre en mètres
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// Fonction de normalisation de texte pour comparaison
function normalizeText(text) {
  return text.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// ========== ROUTES AUTH ==========

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Tous les champs sont requis' });
    }

    // Vérifier si l'email existe déjà
    const existingUser = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(400).json({ error: 'Cet email est déjà utilisé' });
    }

    // Hasher le mot de passe
    const password_hash = await bcrypt.hash(password, 10);

    // Insérer l'utilisateur
    const result = await dbRun('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, password_hash]);

    req.session.userId = result.lastID;
    req.session.username = username;

    res.json({
      success: true,
      user: { id: result.lastID, username, email }
    });
  } catch (error) {
    console.error('Erreur inscription:', error);
    res.status(500).json({ error: 'Erreur lors de l\'inscription' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }

    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    }

    req.session.userId = user.id;
    req.session.username = user.username;

    res.json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email }
    });
  } catch (error) {
    console.error('Erreur connexion:', error);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Erreur lors de la déconnexion' });
    }
    res.json({ success: true });
  });
});

app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Non authentifié' });
  }

  try {
    const user = await dbGet('SELECT id, username, email FROM users WHERE id = ?', [req.session.userId]);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Erreur récupération user:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ========== ROUTES GAMES ==========

app.get('/api/games', async (req, res) => {
  try {
    const games = await dbAll(`
      SELECT g.*, u.username as creator_name,
        (SELECT COUNT(*) FROM steps WHERE game_id = g.id) as steps_count
      FROM games g
      JOIN users u ON g.creator_id = u.id
      WHERE g.is_published = 1
      ORDER BY g.created_at DESC
    `);

    res.json(games);
  } catch (error) {
    console.error('Erreur récupération jeux:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des jeux' });
  }
});

app.get('/api/games/:id', async (req, res) => {
  try {
    const game = await dbGet(`
      SELECT g.*, u.username as creator_name
      FROM games g
      JOIN users u ON g.creator_id = u.id
      WHERE g.id = ?
    `, [req.params.id]);

    if (!game) {
      return res.status(404).json({ error: 'Jeu non trouvé' });
    }

    res.json(game);
  } catch (error) {
    console.error('Erreur récupération jeu:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération du jeu' });
  }
});

app.post('/api/games', requireAuth, async (req, res) => {
  try {
    const { title, description, image_url } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Le titre est requis' });
    }

    const result = await dbRun('INSERT INTO games (title, description, image_url, creator_id) VALUES (?, ?, ?, ?)',
      [title, description, image_url, req.session.userId]);

    res.json({
      success: true,
      gameId: result.lastID
    });
  } catch (error) {
    console.error('Erreur création jeu:', error);
    res.status(500).json({ error: 'Erreur lors de la création du jeu' });
  }
});

app.put('/api/games/:id', requireAuth, async (req, res) => {
  try {
    const { title, description, image_url, is_published } = req.body;
    const gameId = req.params.id;

    // Vérifier que l'utilisateur est le créateur
    const game = await dbGet('SELECT * FROM games WHERE id = ?', [gameId]);
    if (!game) {
      return res.status(404).json({ error: 'Jeu non trouvé' });
    }
    if (game.creator_id !== req.session.userId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    await dbRun('UPDATE games SET title = ?, description = ?, image_url = ?, is_published = ? WHERE id = ?',
      [title, description, image_url, is_published ? 1 : 0, gameId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur modification jeu:', error);
    res.status(500).json({ error: 'Erreur lors de la modification du jeu' });
  }
});

app.delete('/api/games/:id', requireAuth, async (req, res) => {
  try {
    const gameId = req.params.id;

    // Vérifier que l'utilisateur est le créateur
    const game = await dbGet('SELECT * FROM games WHERE id = ?', [gameId]);
    if (!game) {
      return res.status(404).json({ error: 'Jeu non trouvé' });
    }
    if (game.creator_id !== req.session.userId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    await dbRun('DELETE FROM games WHERE id = ?', [gameId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression jeu:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression du jeu' });
  }
});

app.get('/api/my-games', requireAuth, async (req, res) => {
  try {
    const games = await dbAll(`
      SELECT g.*,
        (SELECT COUNT(*) FROM steps WHERE game_id = g.id) as steps_count
      FROM games g
      WHERE g.creator_id = ?
      ORDER BY g.created_at DESC
    `, [req.session.userId]);

    res.json(games);
  } catch (error) {
    console.error('Erreur récupération mes jeux:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération de vos jeux' });
  }
});

// ========== ROUTES STEPS ==========

app.get('/api/games/:id/steps', async (req, res) => {
  try {
    const steps = await dbAll('SELECT * FROM steps WHERE game_id = ? ORDER BY step_order', [req.params.id]);
    res.json(steps);
  } catch (error) {
    console.error('Erreur récupération étapes:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des étapes' });
  }
});

app.post('/api/games/:id/steps', requireAuth, async (req, res) => {
  try {
    const gameId = req.params.id;
    const { title, lore, anecdote, question, answer, answer_type, options, latitude, longitude, radius, hint } = req.body;

    // Vérifier que l'utilisateur est le créateur
    const game = await dbGet('SELECT * FROM games WHERE id = ?', [gameId]);
    if (!game) {
      return res.status(404).json({ error: 'Jeu non trouvé' });
    }
    if (game.creator_id !== req.session.userId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    // Obtenir le prochain step_order
    const maxOrder = await dbGet('SELECT MAX(step_order) as max FROM steps WHERE game_id = ?', [gameId]);
    const step_order = (maxOrder.max || 0) + 1;

    const result = await dbRun(`
      INSERT INTO steps (game_id, title, lore, anecdote, question, answer, answer_type, options, latitude, longitude, radius, step_order, hint)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [gameId, title, lore, anecdote, question, answer, answer_type || 'text',
        options ? JSON.stringify(options) : null, latitude, longitude, radius || 50, step_order, hint]);

    res.json({ success: true, stepId: result.lastID });
  } catch (error) {
    console.error('Erreur création étape:', error);
    res.status(500).json({ error: 'Erreur lors de la création de l\'étape' });
  }
});

app.put('/api/steps/:id', requireAuth, async (req, res) => {
  try {
    const stepId = req.params.id;
    const { title, lore, anecdote, question, answer, answer_type, options, latitude, longitude, radius, hint } = req.body;

    // Vérifier que l'utilisateur est le créateur
    const step = await dbGet(`
      SELECT s.*, g.creator_id
      FROM steps s
      JOIN games g ON s.game_id = g.id
      WHERE s.id = ?
    `, [stepId]);

    if (!step) {
      return res.status(404).json({ error: 'Étape non trouvée' });
    }
    if (step.creator_id !== req.session.userId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    await dbRun(`
      UPDATE steps
      SET title = ?, lore = ?, anecdote = ?, question = ?, answer = ?, answer_type = ?, options = ?, latitude = ?, longitude = ?, radius = ?, hint = ?
      WHERE id = ?
    `, [title, lore, anecdote, question, answer, answer_type || 'text',
        options ? JSON.stringify(options) : null, latitude, longitude, radius || 50, hint, stepId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur modification étape:', error);
    res.status(500).json({ error: 'Erreur lors de la modification de l\'étape' });
  }
});

app.delete('/api/steps/:id', requireAuth, async (req, res) => {
  try {
    const stepId = req.params.id;

    // Vérifier que l'utilisateur est le créateur
    const step = await dbGet(`
      SELECT s.*, g.creator_id
      FROM steps s
      JOIN games g ON s.game_id = g.id
      WHERE s.id = ?
    `, [stepId]);

    if (!step) {
      return res.status(404).json({ error: 'Étape non trouvée' });
    }
    if (step.creator_id !== req.session.userId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    await dbRun('DELETE FROM steps WHERE id = ?', [stepId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression étape:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression de l\'étape' });
  }
});

// ========== ROUTES GAMEPLAY ==========

app.post('/api/play/:gameId/start', requireAuth, async (req, res) => {
  try {
    const gameId = req.params.gameId;
    const userId = req.session.userId;

    // Vérifier si une partie est déjà en cours
    const existingGame = await dbGet(`
      SELECT * FROM history
      WHERE user_id = ? AND game_id = ? AND is_completed = 0
    `, [userId, gameId]);

    if (existingGame) {
      return res.json({ historyId: existingGame.id, currentStep: existingGame.current_step });
    }

    // Créer une nouvelle partie
    const result = await dbRun('INSERT INTO history (user_id, game_id, current_step) VALUES (?, ?, ?)',
      [userId, gameId, 0]);

    res.json({ historyId: result.lastID, currentStep: 0 });
  } catch (error) {
    console.error('Erreur démarrage partie:', error);
    res.status(500).json({ error: 'Erreur lors du démarrage de la partie' });
  }
});

app.post('/api/play/:gameId/validate-position', requireAuth, async (req, res) => {
  try {
    const gameId = req.params.gameId;
    const { latitude, longitude, stepId } = req.body;

    // Récupérer l'étape
    const step = await dbGet('SELECT * FROM steps WHERE id = ? AND game_id = ?', [stepId, gameId]);
    if (!step) {
      return res.status(404).json({ error: 'Étape non trouvée' });
    }

    // Calculer la distance
    const distance = getDistance(latitude, longitude, step.latitude, step.longitude);

    if (distance <= step.radius) {
      res.json({ valid: true, distance: Math.round(distance) });
    } else {
      res.json({ valid: false, distance: Math.round(distance), required: step.radius });
    }
  } catch (error) {
    console.error('Erreur validation position:', error);
    res.status(500).json({ error: 'Erreur lors de la validation de la position' });
  }
});

app.post('/api/play/:gameId/validate-answer', requireAuth, async (req, res) => {
  try {
    const gameId = req.params.gameId;
    const userId = req.session.userId;
    const { stepId, answer } = req.body;

    // Récupérer l'étape
    const step = await dbGet('SELECT * FROM steps WHERE id = ? AND game_id = ?', [stepId, gameId]);
    if (!step) {
      return res.status(404).json({ error: 'Étape non trouvée' });
    }

    // Normaliser et comparer les réponses
    const isCorrect = normalizeText(answer) === normalizeText(step.answer);

    if (isCorrect) {
      // Récupérer l'historique
      const history = await dbGet(`
        SELECT * FROM history
        WHERE user_id = ? AND game_id = ? AND is_completed = 0
      `, [userId, gameId]);

      if (history) {
        // Marquer l'étape comme complétée
        await dbRun('INSERT INTO completed_steps (history_id, step_id) VALUES (?, ?)', [history.id, stepId]);

        // Vérifier s'il y a d'autres étapes
        const nextStep = await dbGet(`
          SELECT * FROM steps
          WHERE game_id = ? AND step_order > ?
          ORDER BY step_order
          LIMIT 1
        `, [gameId, step.step_order]);

        if (!nextStep) {
          // Jeu terminé
          await dbRun('UPDATE history SET is_completed = 1, completed_at = CURRENT_TIMESTAMP WHERE id = ?', [history.id]);
          res.json({ correct: true, completed: true });
        } else {
          // Passer à l'étape suivante
          await dbRun('UPDATE history SET current_step = ? WHERE id = ?', [step.step_order, history.id]);
          res.json({ correct: true, completed: false, nextStepId: nextStep.id });
        }
      } else {
        res.json({ correct: true });
      }
    } else {
      res.json({ correct: false });
    }
  } catch (error) {
    console.error('Erreur validation réponse:', error);
    res.status(500).json({ error: 'Erreur lors de la validation de la réponse' });
  }
});

app.get('/api/history', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;

    const history = await dbAll(`
      SELECT h.*, g.title as game_title, g.image_url,
        (SELECT COUNT(*) FROM completed_steps WHERE history_id = h.id) as completed_steps_count,
        (SELECT COUNT(*) FROM steps WHERE game_id = h.game_id) as total_steps
      FROM history h
      JOIN games g ON h.game_id = g.id
      WHERE h.user_id = ?
      ORDER BY h.started_at DESC
    `, [userId]);

    res.json(history);
  } catch (error) {
    console.error('Erreur récupération historique:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération de l\'historique' });
  }
});

// Démarrage du serveur
async function startServer() {
  await initPool();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Paris Fantome - Serveur demarre sur le port ${PORT}`);
    console.log(`http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Erreur demarrage serveur:', err);
  process.exit(1);
});
