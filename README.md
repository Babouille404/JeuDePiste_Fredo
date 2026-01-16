# Paris Fantôme

Application web complète pour créer et jouer des jeux de piste en réalité dans Paris.

## Stack Technique

- **Backend**: Node.js + Express
- **Base de données**: SQLite (better-sqlite3)
- **Authentification**: bcryptjs + express-session
- **Frontend**: HTML/CSS/JS vanilla
- **GPS**: HTML5 Geolocation API

## Installation

1. Installer les dépendances :
```bash
npm install
```

2. Le fichier `.env` est déjà configuré pour le développement. Pour la production, modifiez les valeurs dans `.env` :
```
PORT=8100
SESSION_SECRET=votre_secret_aleatoire_ici
NODE_ENV=production
```

## Lancement

```bash
npm start
```

L'application sera accessible sur `http://localhost:8100`

## Compte de démonstration

Un compte de test est automatiquement créé au premier lancement :
- Email : `demo@parisfantome.fr`
- Mot de passe : `demo123`

Deux jeux de démonstration sont également disponibles :
1. **Mystères du Marais** - 3 étapes autour de la Place des Vosges
2. **Fantômes de Montmartre** - 3 étapes autour du Sacré-Cœur

## Fonctionnalités

### Authentification
- Inscription et connexion sécurisées
- Sessions avec cookies
- Mots de passe hashés avec bcrypt

### Création de jeux
- Formulaire de création de jeu (titre, description, image)
- Ajout d'étapes avec :
  - Titre, lore, anecdote
  - Question (texte libre ou QCM)
  - Coordonnées GPS et rayon de validation
  - Indice optionnel
- Publication/dépublication des jeux

### Gameplay
1. Sélection d'un jeu depuis la liste
2. Affichage de l'histoire et des anecdotes
3. Validation GPS (formule de Haversine)
4. Déblocage de la question une fois sur place
5. Validation de la réponse
6. Progression vers l'étape suivante
7. Écran de victoire à la fin

### Historique
- Suivi des parties en cours et terminées
- Reprise d'une partie non terminée

## Structure du projet

```
paris-fantome/
├── server.js           # Point d'entrée Express
├── package.json
├── .env                # Variables environnement
├── data/
│   └── database.sqlite # Base de données SQLite
└── public/
    ├── index.html
    ├── css/
    │   └── styles.css
    └── js/
        └── app.js
```

## Déploiement sur AlwaysData

1. Créer une application Node.js dans l'admin AlwaysData
2. Uploader tous les fichiers du projet
3. S'assurer que le dossier `data/` est writable
4. Configurer les variables d'environnement dans `.env`
5. Lancer avec `npm install && npm start`

## API Endpoints

### Authentification
- `POST /api/auth/register` - Inscription
- `POST /api/auth/login` - Connexion
- `POST /api/auth/logout` - Déconnexion
- `GET /api/auth/me` - Utilisateur connecté

### Jeux
- `GET /api/games` - Liste des jeux publiés
- `GET /api/games/:id` - Détail d'un jeu
- `POST /api/games` - Créer un jeu
- `PUT /api/games/:id` - Modifier un jeu
- `DELETE /api/games/:id` - Supprimer un jeu
- `GET /api/my-games` - Mes jeux créés

### Étapes
- `GET /api/games/:id/steps` - Liste des étapes
- `POST /api/games/:id/steps` - Ajouter une étape
- `PUT /api/steps/:id` - Modifier une étape
- `DELETE /api/steps/:id` - Supprimer une étape

### Gameplay
- `POST /api/play/:gameId/start` - Démarrer une partie
- `POST /api/play/:gameId/validate-position` - Valider la position GPS
- `POST /api/play/:gameId/validate-answer` - Valider une réponse
- `GET /api/history` - Historique des parties

## Licence

MIT
