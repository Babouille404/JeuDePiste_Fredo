// ========== État Global ==========
let currentUser = null;
let currentGame = null;
let currentHistory = null;
let currentStepIndex = 0;
let allSteps = [];
let userPosition = null;

// ========== Initialisation ==========
document.addEventListener('DOMContentLoaded', () => {
  initApp();
  checkAuth();
  setupEventListeners();
});

async function initApp() {
  // Charger la vue par défaut
  showView('home');

  // Vérifier si l'utilisateur a accepté la géolocalisation
  if ('geolocation' in navigator) {
    navigator.geolocation.watchPosition(
      (position) => {
        userPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
      },
      (error) => {
        console.log('Géolocalisation non disponible:', error);
      }
    );
  }
}

// ========== Gestion de l'Authentification ==========
async function checkAuth() {
  try {
    const response = await fetch('/api/auth/me');
    if (response.ok) {
      const data = await response.json();
      currentUser = data.user;
      updateAuthUI(true);
    } else {
      currentUser = null;
      updateAuthUI(false);
    }
  } catch (error) {
    console.error('Erreur vérification auth:', error);
    updateAuthUI(false);
  }
}

function updateAuthUI(isAuthenticated) {
  const authRequired = document.querySelectorAll('.auth-required');
  const guestOnly = document.querySelectorAll('.guest-only');

  authRequired.forEach(el => {
    el.style.display = isAuthenticated ? '' : 'none';
  });

  guestOnly.forEach(el => {
    el.style.display = isAuthenticated ? 'none' : '';
  });
}

// ========== Event Listeners ==========
function setupEventListeners() {
  // Navigation
  document.querySelectorAll('[data-view]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = e.target.getAttribute('data-view');
      showView(view);
    });
  });

  // Burger menu
  document.getElementById('burger').addEventListener('click', () => {
    document.getElementById('navMenu').classList.toggle('active');
  });

  // Formulaires
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('registerForm').addEventListener('submit', handleRegister);
  document.getElementById('gameForm').addEventListener('submit', handleSaveGame);
  document.getElementById('stepForm').addEventListener('submit', handleSaveStep);

  // Boutons
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('showRegister').addEventListener('click', () => showView('register'));
  document.getElementById('showLogin').addEventListener('click', () => showView('login'));
  document.getElementById('addStepBtn').addEventListener('click', () => openStepModal());
  document.getElementById('backToGames').addEventListener('click', () => showView('games'));

  // Modals
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.closest('.modal').id));
  });

  // Type de réponse dans le formulaire d'étape
  document.getElementById('stepAnswerType').addEventListener('change', (e) => {
    const isQCM = e.target.value === 'qcm';
    document.getElementById('textAnswerGroup').style.display = isQCM ? 'none' : 'block';
    document.getElementById('qcmAnswerGroup').style.display = isQCM ? 'block' : 'none';
  });
}

// ========== Gestion des Vues ==========
function showView(viewName) {
  // Fermer le menu mobile
  document.getElementById('navMenu').classList.remove('active');

  // Masquer toutes les vues
  document.querySelectorAll('.view').forEach(view => {
    view.classList.remove('active');
  });

  // Afficher la vue demandée
  const view = document.getElementById(`view-${viewName}`);
  if (view) {
    view.classList.add('active');

    // Charger les données si nécessaire
    switch(viewName) {
      case 'games':
        loadGames();
        break;
      case 'my-games':
        loadMyGames();
        break;
      case 'history':
        loadHistory();
        break;
      case 'create':
        resetGameForm();
        break;
    }
  }
}

// ========== Authentification Handlers ==========
async function handleLogin(e) {
  e.preventDefault();

  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
      currentUser = data.user;
      updateAuthUI(true);
      showToast('Connexion réussie !', 'success');
      showView('games');
    } else {
      showToast(data.error || 'Erreur de connexion', 'error');
    }
  } catch (error) {
    console.error('Erreur login:', error);
    showToast('Erreur de connexion', 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();

  const username = document.getElementById('registerUsername').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });

    const data = await response.json();

    if (response.ok) {
      currentUser = data.user;
      updateAuthUI(true);
      showToast('Inscription réussie !', 'success');
      showView('games');
    } else {
      showToast(data.error || 'Erreur d\'inscription', 'error');
    }
  } catch (error) {
    console.error('Erreur register:', error);
    showToast('Erreur d\'inscription', 'error');
  }
}

async function handleLogout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
    currentUser = null;
    updateAuthUI(false);
    showToast('Déconnexion réussie', 'success');
    showView('home');
  } catch (error) {
    console.error('Erreur logout:', error);
  }
}

// ========== Gestion des Jeux ==========
async function loadGames() {
  try {
    const response = await fetch('/api/games');
    const games = await response.json();

    const container = document.getElementById('gamesList');

    if (games.length === 0) {
      container.innerHTML = '<p class="text-center">Aucun jeu disponible pour le moment.</p>';
      return;
    }

    container.innerHTML = games.map(game => `
      <div class="game-card" onclick="startGame(${game.id})">
        <img src="${game.image_url || 'https://via.placeholder.com/400x200?text=Paris+Fantome'}"
             alt="${game.title}" class="game-card-image">
        <div class="game-card-content">
          <h3 class="game-card-title">${game.title}</h3>
          <p class="game-card-description">${game.description || ''}</p>
          <div class="game-card-meta">
            <span>Par ${game.creator_name}</span>
            <span class="game-card-badge">${game.steps_count} étapes</span>
          </div>
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Erreur chargement jeux:', error);
    showToast('Erreur de chargement des jeux', 'error');
  }
}

async function loadMyGames() {
  if (!currentUser) {
    showView('login');
    return;
  }

  try {
    const response = await fetch('/api/my-games');
    const games = await response.json();

    const container = document.getElementById('myGamesList');

    if (games.length === 0) {
      container.innerHTML = '<p class="text-center">Vous n\'avez pas encore créé de jeux.</p>';
      return;
    }

    container.innerHTML = games.map(game => `
      <div class="game-card">
        <img src="${game.image_url || 'https://via.placeholder.com/400x200?text=Paris+Fantome'}"
             alt="${game.title}" class="game-card-image">
        <div class="game-card-content">
          <h3 class="game-card-title">${game.title}</h3>
          <p class="game-card-description">${game.description || ''}</p>
          <div class="game-card-meta">
            <span class="game-card-badge">${game.steps_count} étapes</span>
            <span>${game.is_published ? '✓ Publié' : '✗ Brouillon'}</span>
          </div>
          <div class="step-actions mt-1">
            <button class="btn btn-primary" onclick="editGame(${game.id})">Éditer</button>
            <button class="btn btn-secondary" onclick="togglePublish(${game.id}, ${game.is_published})">
              ${game.is_published ? 'Dépublier' : 'Publier'}
            </button>
            <button class="btn btn-danger" onclick="deleteGame(${game.id})">Supprimer</button>
          </div>
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Erreur chargement mes jeux:', error);
    showToast('Erreur de chargement', 'error');
  }
}

function resetGameForm() {
  document.getElementById('gameId').value = '';
  document.getElementById('gameTitle').value = '';
  document.getElementById('gameDescription').value = '';
  document.getElementById('gameImage').value = '';
  document.getElementById('stepsSection').style.display = 'none';
}

async function handleSaveGame(e) {
  e.preventDefault();

  const gameId = document.getElementById('gameId').value;
  const title = document.getElementById('gameTitle').value;
  const description = document.getElementById('gameDescription').value;
  const image_url = document.getElementById('gameImage').value;

  try {
    const url = gameId ? `/api/games/${gameId}` : '/api/games';
    const method = gameId ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, image_url, is_published: 0 })
    });

    const data = await response.json();

    if (response.ok) {
      showToast(gameId ? 'Jeu modifié !' : 'Jeu créé !', 'success');

      if (!gameId) {
        document.getElementById('gameId').value = data.gameId;
      }

      document.getElementById('stepsSection').style.display = 'block';
      loadGameSteps(gameId || data.gameId);
    } else {
      showToast(data.error || 'Erreur de sauvegarde', 'error');
    }
  } catch (error) {
    console.error('Erreur sauvegarde jeu:', error);
    showToast('Erreur de sauvegarde', 'error');
  }
}

async function editGame(gameId) {
  try {
    const response = await fetch(`/api/games/${gameId}`);
    const game = await response.json();

    document.getElementById('gameId').value = game.id;
    document.getElementById('gameTitle').value = game.title;
    document.getElementById('gameDescription').value = game.description || '';
    document.getElementById('gameImage').value = game.image_url || '';

    document.getElementById('stepsSection').style.display = 'block';
    loadGameSteps(gameId);

    showView('create');
  } catch (error) {
    console.error('Erreur chargement jeu:', error);
    showToast('Erreur de chargement', 'error');
  }
}

async function togglePublish(gameId, isPublished) {
  try {
    const game = await fetch(`/api/games/${gameId}`).then(r => r.json());

    const response = await fetch(`/api/games/${gameId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: game.title,
        description: game.description,
        image_url: game.image_url,
        is_published: isPublished ? 0 : 1
      })
    });

    if (response.ok) {
      showToast(isPublished ? 'Jeu dépublié' : 'Jeu publié !', 'success');
      loadMyGames();
    }
  } catch (error) {
    console.error('Erreur publication:', error);
    showToast('Erreur de publication', 'error');
  }
}

async function deleteGame(gameId) {
  if (!confirm('Êtes-vous sûr de vouloir supprimer ce jeu ?')) {
    return;
  }

  try {
    const response = await fetch(`/api/games/${gameId}`, { method: 'DELETE' });

    if (response.ok) {
      showToast('Jeu supprimé', 'success');
      loadMyGames();
    }
  } catch (error) {
    console.error('Erreur suppression:', error);
    showToast('Erreur de suppression', 'error');
  }
}

// ========== Gestion des Étapes ==========
async function loadGameSteps(gameId) {
  try {
    const response = await fetch(`/api/games/${gameId}/steps`);
    const steps = await response.json();

    const container = document.getElementById('stepsList');

    if (steps.length === 0) {
      container.innerHTML = '<p class="text-center">Aucune étape. Ajoutez-en une !</p>';
      return;
    }

    container.innerHTML = steps.map(step => `
      <div class="step-item">
        <div class="step-item-header">
          <h4 class="step-item-title">Étape ${step.step_order}: ${step.title}</h4>
          <div class="step-item-actions">
            <button class="btn btn-secondary" onclick="editStep(${step.id})">Éditer</button>
            <button class="btn btn-danger" onclick="deleteStep(${step.id})">Supprimer</button>
          </div>
        </div>
        <div class="step-item-meta">
          <p>${step.question}</p>
          <p>📍 ${step.latitude}, ${step.longitude} (Rayon: ${step.radius}m)</p>
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Erreur chargement étapes:', error);
  }
}

function openStepModal(stepId = null) {
  const gameId = document.getElementById('gameId').value;

  if (!gameId) {
    showToast('Veuillez d\'abord sauvegarder le jeu', 'error');
    return;
  }

  // Reset form
  document.getElementById('stepForm').reset();
  document.getElementById('stepId').value = stepId || '';
  document.getElementById('stepGameId').value = gameId;
  document.getElementById('stepAnswerType').value = 'text';
  document.getElementById('textAnswerGroup').style.display = 'block';
  document.getElementById('qcmAnswerGroup').style.display = 'none';

  openModal('stepModal');
}

async function editStep(stepId) {
  try {
    const gameId = document.getElementById('gameId').value;
    const response = await fetch(`/api/games/${gameId}/steps`);
    const steps = await response.json();
    const step = steps.find(s => s.id === stepId);

    if (!step) return;

    document.getElementById('stepId').value = step.id;
    document.getElementById('stepGameId').value = step.game_id;
    document.getElementById('stepTitle').value = step.title;
    document.getElementById('stepLore').value = step.lore || '';
    document.getElementById('stepAnecdote').value = step.anecdote || '';
    document.getElementById('stepQuestion').value = step.question;
    document.getElementById('stepAnswerType').value = step.answer_type;
    document.getElementById('stepLatitude').value = step.latitude;
    document.getElementById('stepLongitude').value = step.longitude;
    document.getElementById('stepRadius').value = step.radius;
    document.getElementById('stepHint').value = step.hint || '';

    if (step.answer_type === 'qcm') {
      document.getElementById('textAnswerGroup').style.display = 'none';
      document.getElementById('qcmAnswerGroup').style.display = 'block';
      const options = JSON.parse(step.options || '[]');
      document.getElementById('stepOption1').value = options[0] || '';
      document.getElementById('stepOption2').value = options[1] || '';
      document.getElementById('stepOption3').value = options[2] || '';
      document.getElementById('stepOption4').value = options[3] || '';
      document.getElementById('stepAnswer').value = options[0] || '';
    } else {
      document.getElementById('textAnswerGroup').style.display = 'block';
      document.getElementById('qcmAnswerGroup').style.display = 'none';
      document.getElementById('stepAnswer').value = step.answer;
    }

    openModal('stepModal');
  } catch (error) {
    console.error('Erreur chargement étape:', error);
  }
}

async function handleSaveStep(e) {
  e.preventDefault();

  const stepId = document.getElementById('stepId').value;
  const gameId = document.getElementById('stepGameId').value;
  const answerType = document.getElementById('stepAnswerType').value;

  let answer, options = null;

  if (answerType === 'qcm') {
    const opt1 = document.getElementById('stepOption1').value;
    const opt2 = document.getElementById('stepOption2').value;
    const opt3 = document.getElementById('stepOption3').value;
    const opt4 = document.getElementById('stepOption4').value;
    options = [opt1, opt2, opt3, opt4].filter(o => o.trim());
    answer = opt1; // La première option est la bonne réponse
  } else {
    answer = document.getElementById('stepAnswer').value;
  }

  const stepData = {
    title: document.getElementById('stepTitle').value,
    lore: document.getElementById('stepLore').value,
    anecdote: document.getElementById('stepAnecdote').value,
    question: document.getElementById('stepQuestion').value,
    answer,
    answer_type: answerType,
    options,
    latitude: parseFloat(document.getElementById('stepLatitude').value),
    longitude: parseFloat(document.getElementById('stepLongitude').value),
    radius: parseInt(document.getElementById('stepRadius').value),
    hint: document.getElementById('stepHint').value
  };

  try {
    const url = stepId ? `/api/steps/${stepId}` : `/api/games/${gameId}/steps`;
    const method = stepId ? 'PUT' : 'POST';

    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stepData)
    });

    if (response.ok) {
      showToast(stepId ? 'Étape modifiée !' : 'Étape ajoutée !', 'success');
      closeModal('stepModal');
      loadGameSteps(gameId);
    }
  } catch (error) {
    console.error('Erreur sauvegarde étape:', error);
    showToast('Erreur de sauvegarde', 'error');
  }
}

async function deleteStep(stepId) {
  if (!confirm('Supprimer cette étape ?')) return;

  try {
    const response = await fetch(`/api/steps/${stepId}`, { method: 'DELETE' });

    if (response.ok) {
      showToast('Étape supprimée', 'success');
      const gameId = document.getElementById('gameId').value;
      loadGameSteps(gameId);
    }
  } catch (error) {
    console.error('Erreur suppression étape:', error);
    showToast('Erreur de suppression', 'error');
  }
}

// ========== Gameplay ==========
async function startGame(gameId) {
  if (!currentUser) {
    showToast('Veuillez vous connecter pour jouer', 'error');
    showView('login');
    return;
  }

  try {
    // Charger les infos du jeu
    const gameResponse = await fetch(`/api/games/${gameId}`);
    currentGame = await gameResponse.json();

    // Charger les étapes
    const stepsResponse = await fetch(`/api/games/${gameId}/steps`);
    allSteps = await stepsResponse.json();

    if (allSteps.length === 0) {
      showToast('Ce jeu n\'a pas encore d\'étapes', 'error');
      return;
    }

    // Démarrer la partie
    const startResponse = await fetch(`/api/play/${gameId}/start`, { method: 'POST' });
    const startData = await startResponse.json();
    currentHistory = { id: startData.historyId };

    // Afficher la première étape
    currentStepIndex = 0;
    displayStep();
    showView('play');
  } catch (error) {
    console.error('Erreur démarrage jeu:', error);
    showToast('Erreur de démarrage', 'error');
  }
}

function displayStep() {
  const step = allSteps[currentStepIndex];

  if (!step) {
    displayVictory();
    return;
  }

  const gameDetail = document.getElementById('gameDetail');
  gameDetail.innerHTML = `
    <div class="game-card">
      <img src="${currentGame.image_url || 'https://via.placeholder.com/800x200'}"
           alt="${currentGame.title}" class="game-card-image">
      <div class="game-card-content">
        <h2 class="game-card-title">${currentGame.title}</h2>
        <p class="game-card-meta">Étape ${currentStepIndex + 1} / ${allSteps.length}</p>
      </div>
    </div>
  `;

  const stepContainer = document.getElementById('stepContainer');
  stepContainer.innerHTML = `
    <div class="step-container">
      <div class="step-header">
        <h2 class="step-title">${step.title}</h2>
        <p class="step-order">Étape ${step.step_order}</p>
      </div>

      ${step.lore ? `<div class="step-lore">${step.lore}</div>` : ''}
      ${step.anecdote ? `<div class="step-anecdote"><strong>Le saviez-vous ?</strong> ${step.anecdote}</div>` : ''}

      <div id="positionCheck">
        <p>📍 Rendez-vous au point indiqué pour continuer</p>
        <button class="btn btn-primary" onclick="checkPosition()">Vérifier ma position</button>
      </div>

      <div id="questionSection" style="display:none;">
        <h3 class="step-question">${step.question}</h3>

        ${step.answer_type === 'qcm' ? `
          <div class="qcm-options" id="qcmOptions"></div>
        ` : `
          <div class="form-group">
            <input type="text" id="answerInput" placeholder="Votre réponse">
          </div>
        `}

        ${step.hint ? `<p><em>💡 Indice: ${step.hint}</em></p>` : ''}

        <button class="btn btn-success" onclick="checkAnswer()">Valider la réponse</button>
      </div>

      <div id="positionStatus"></div>
    </div>
  `;

  // Si QCM, afficher les options
  if (step.answer_type === 'qcm') {
    const options = JSON.parse(step.options || '[]');
    const qcmContainer = document.getElementById('qcmOptions');
    qcmContainer.innerHTML = options.map((option, index) => `
      <div class="qcm-option" onclick="selectQCM(this, '${option}')">
        ${option}
      </div>
    `).join('');
  }
}

async function checkPosition() {
  const step = allSteps[currentStepIndex];

  if (!userPosition) {
    showToast('Géolocalisation non disponible. Veuillez activer votre GPS.', 'error');
    return;
  }

  try {
    const response = await fetch(`/api/play/${currentGame.id}/validate-position`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stepId: step.id,
        latitude: userPosition.latitude,
        longitude: userPosition.longitude
      })
    });

    const data = await response.json();
    const statusDiv = document.getElementById('positionStatus');

    if (data.valid) {
      statusDiv.innerHTML = `
        <div class="position-status success">
          ✓ Vous êtes au bon endroit ! (Distance: ${data.distance}m)
        </div>
      `;
      document.getElementById('positionCheck').style.display = 'none';
      document.getElementById('questionSection').style.display = 'block';
    } else {
      statusDiv.innerHTML = `
        <div class="position-status error">
          ✗ Vous êtes trop loin. Distance: ${data.distance}m (requis: ${data.required}m)
        </div>
      `;
    }
  } catch (error) {
    console.error('Erreur validation position:', error);
    showToast('Erreur de validation', 'error');
  }
}

let selectedAnswer = null;

function selectQCM(element, answer) {
  document.querySelectorAll('.qcm-option').forEach(opt => {
    opt.classList.remove('selected');
  });
  element.classList.add('selected');
  selectedAnswer = answer;
}

async function checkAnswer() {
  const step = allSteps[currentStepIndex];
  let answer;

  if (step.answer_type === 'qcm') {
    answer = selectedAnswer;
    if (!answer) {
      showToast('Veuillez sélectionner une réponse', 'error');
      return;
    }
  } else {
    answer = document.getElementById('answerInput').value.trim();
    if (!answer) {
      showToast('Veuillez entrer une réponse', 'error');
      return;
    }
  }

  try {
    const response = await fetch(`/api/play/${currentGame.id}/validate-answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stepId: step.id,
        answer
      })
    });

    const data = await response.json();

    if (data.correct) {
      showToast('Bonne réponse ! 🎉', 'success');

      if (data.completed) {
        displayVictory();
      } else {
        setTimeout(() => {
          currentStepIndex++;
          displayStep();
        }, 1500);
      }
    } else {
      showToast('Mauvaise réponse, réessayez !', 'error');
    }
  } catch (error) {
    console.error('Erreur validation réponse:', error);
    showToast('Erreur de validation', 'error');
  }
}

function displayVictory() {
  const stepContainer = document.getElementById('stepContainer');
  stepContainer.innerHTML = `
    <div class="victory-screen">
      <h2>🎭 Félicitations !</h2>
      <p>Vous avez terminé le jeu "${currentGame.title}" avec succès !</p>
      <button class="btn btn-primary mt-2" onclick="showView('games')">Découvrir d'autres jeux</button>
    </div>
  `;
}

// ========== Historique ==========
async function loadHistory() {
  if (!currentUser) {
    showView('login');
    return;
  }

  try {
    const response = await fetch('/api/history');
    const history = await response.json();

    const container = document.getElementById('historyList');

    if (history.length === 0) {
      container.innerHTML = '<p class="text-center">Vous n\'avez pas encore joué à de jeux.</p>';
      return;
    }

    container.innerHTML = history.map(h => `
      <div class="game-card">
        <img src="${h.image_url || 'https://via.placeholder.com/400x200'}"
             alt="${h.game_title}" class="game-card-image">
        <div class="game-card-content">
          <h3 class="game-card-title">${h.game_title}</h3>
          <div class="game-card-meta">
            <span>${h.completed_steps_count} / ${h.total_steps} étapes</span>
            <span class="game-card-badge">${h.is_completed ? '✓ Terminé' : 'En cours'}</span>
          </div>
          ${!h.is_completed ? `
            <button class="btn btn-primary mt-1" onclick="startGame(${h.game_id})">Continuer</button>
          ` : ''}
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Erreur chargement historique:', error);
    showToast('Erreur de chargement', 'error');
  }
}

// ========== Utilitaires ==========
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

function openModal(modalId) {
  document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}
