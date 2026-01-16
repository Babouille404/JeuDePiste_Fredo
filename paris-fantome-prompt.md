# Paris Fantôme — Jeu de Piste IRL Paris

## Contexte

Application web complète pour créer et jouer des jeux de piste en réalité dans Paris. Hébergement cible : **AlwaysData**.

## Stack Technique

| Composant | Choix | Justification |
|-----------|-------|---------------|
| Backend | Node.js + Express | App Node sur AlwaysData |
| BDD | SQLite (better-sqlite3) | Fichier local, pas de config MySQL |
| Auth | bcryptjs + express-session | Sessions serveur |
| Frontend | HTML/CSS/JS vanilla | Léger, pas de build |
| GPS | HTML5 Geolocation API | Natif navigateur |

## Structure Projet

```
paris-fantome/
├── server.js           # Point d'entrée Express
├── package.json
├── .env                # Variables environnement
├── data/
│   └── database.sqlite # BDD SQLite
└── public/
    ├── index.html
    ├── css/
    │   └── styles.css
    └── js/
        └── app.js
```

## Base de Données

### users
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | INTEGER | PK, AUTO |
| username | TEXT | NOT NULL |
| email | TEXT | UNIQUE |
| password_hash | TEXT | NOT NULL |
| created_at | DATETIME | DEFAULT NOW |

### games
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | INTEGER | PK, AUTO |
| title | TEXT | NOT NULL |
| description | TEXT | |
| image_url | TEXT | |
| creator_id | INTEGER | FK users |
| is_published | BOOLEAN | DEFAULT 0 |
| created_at | DATETIME | DEFAULT NOW |

### steps
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | INTEGER | PK, AUTO |
| game_id | INTEGER | FK games |
| title | TEXT | NOT NULL |
| lore | TEXT | |
| anecdote | TEXT | |
| question | TEXT | NOT NULL |
| answer | TEXT | NOT NULL |
| answer_type | TEXT | 'text' ou 'qcm' |
| options | TEXT | JSON si QCM |
| latitude | REAL | NOT NULL |
| longitude | REAL | NOT NULL |
| radius | INTEGER | Mètres, défaut 50 |
| step_order | INTEGER | |
| hint | TEXT | Indice optionnel |

### history
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | INTEGER | PK, AUTO |
| user_id | INTEGER | FK users |
| game_id | INTEGER | FK games |
| current_step | INTEGER | Étape en cours |
| is_completed | BOOLEAN | DEFAULT 0 |
| started_at | DATETIME | |
| completed_at | DATETIME | |

### completed_steps
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | INTEGER | PK, AUTO |
| history_id | INTEGER | FK history |
| step_id | INTEGER | FK steps |
| completed_at | DATETIME | |

## API Endpoints

### Auth
- `POST /api/auth/register` — Inscription
- `POST /api/auth/login` — Connexion
- `POST /api/auth/logout` — Déconnexion
- `GET /api/auth/me` — User connecté

### Games
- `GET /api/games` — Liste jeux publiés
- `GET /api/games/:id` — Détail jeu
- `POST /api/games` — Créer jeu
- `PUT /api/games/:id` — Modifier jeu
- `DELETE /api/games/:id` — Supprimer jeu
- `GET /api/games/:id/export` — Export JSON
- `POST /api/games/import` — Import JSON
- `GET /api/my-games` — Mes jeux créés

### Steps
- `GET /api/games/:id/steps` — Liste étapes
- `POST /api/games/:id/steps` — Ajouter étape
- `PUT /api/steps/:id` — Modifier étape
- `DELETE /api/steps/:id` — Supprimer étape
- `PUT /api/games/:id/steps/reorder` — Réordonner

### Gameplay
- `POST /api/play/:gameId/start` — Démarrer partie
- `POST /api/play/:gameId/validate-position` — Valider GPS
- `POST /api/play/:gameId/validate-answer` — Valider réponse
- `GET /api/history` — Historique parties

## Fonctionnalités

### Authentification
- Hash bcrypt pour mots de passe
- Sessions Express avec cookie sécurisé
- Middleware auth pour routes protégées

### Création de Jeu
1. Formulaire infos générales (titre, description, image)
2. Interface ajout étapes avec champs :
   - Titre, lore, anecdote
   - Question + réponse (texte libre ou QCM)
   - Coordonnées GPS + rayon validation
   - Indice optionnel
3. Drag-and-drop réorganisation étapes
4. Bouton publier/dépublier

### Gameplay
1. Sélection jeu depuis liste cards
2. Affichage étape : lore + anecdote
3. Bouton "Valider position" → vérification GPS Haversine
4. Si position OK → déblocage champ réponse
5. Validation réponse (insensible casse/accents)
6. Progression vers étape suivante
7. Écran victoire à la fin
8. Sauvegarde progression en BDD

### Validation GPS (Haversine)
```javascript
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) *
            Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
```

## Design

### Palette
- Fond : `#0a0a0f` (noir profond)
- Cards : `#12121a`
- Accent primaire : `#c9a86c` (or)
- Accent secondaire : `#7b68c4` (violet)
- Texte : `#e8e6e3`

### Typographie
- Titres : Cormorant Garamond (serif élégant)
- Corps : Raleway (sans-serif lisible)

### UI
- Cards avec hover effects (translateY, glow)
- Animations subtiles (fade-in, float)
- Responsive mobile-first
- Navigation burger sur mobile
- Toast notifications
- Modals pour confirmations

## Config AlwaysData

### package.json
```json
{
  "name": "paris-fantome",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "better-sqlite3": "^9.4.3",
    "bcryptjs": "^2.4.3",
    "express-session": "^1.17.3",
    "dotenv": "^16.4.1"
  }
}
```

### .env
```
PORT=8100
SESSION_SECRET=votre_secret_aleatoire_ici
NODE_ENV=production
```

### Notes déploiement
- Créer une application Node.js dans l'admin AlwaysData
- Dossier `data/` doit être persistant et writable
- Port assigné par AlwaysData (variable ou fixe selon config)
- Lancer avec `npm start`

## Données Démo

Inclure 2 jeux pré-remplis :
1. **Mystères du Marais** (3 étapes autour Place des Vosges)
2. **Fantômes de Montmartre** (3 étapes autour Sacré-Cœur)

Compte test : `demo@parisfantome.fr` / `demo123`

## Contraintes

- Pas de framework frontend (React, Vue, etc.)
- Pas de TypeScript
- Pas de Docker
- Code commenté en français
- Fichiers séparés : server.js, public/index.html, public/css/styles.css, public/js/app.js
- Tout le CSS dans un seul fichier
- Tout le JS frontend dans un seul fichier

## Livrables

Génère tous les fichiers complets et fonctionnels :
1. `package.json`
2. `server.js` (backend complet)
3. `public/index.html` (structure HTML)
4. `public/css/styles.css` (design complet)
5. `public/js/app.js` (logique frontend)

Le code doit être prêt à déployer sur AlwaysData après `npm install && npm start`.
