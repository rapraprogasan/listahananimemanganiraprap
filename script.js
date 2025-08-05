// Initialize Firebase
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_AUTH_DOMAIN",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// DOM Elements
const animeGrid = document.getElementById('animeGrid');
const searchInput = document.getElementById('searchInput');
const searchButton = document.getElementById('searchButton');
const filterButtons = document.querySelectorAll('.filter-btn');
const addNewBtn = document.getElementById('addNewBtn');
const animeModal = document.getElementById('animeModal');
const videoModal = document.getElementById('videoModal');
const closeBtns = document.querySelectorAll('.close-btn, .video-close-btn');
const animeForm = document.getElementById('animeForm');
const loadingScreen = document.getElementById('loadingScreen');
const mainContent = document.getElementById('mainContent');

// Current filter and search term
let currentFilter = 'all';
let currentSearchTerm = '';
let editingAnimeId = null;

// Loading screen
window.addEventListener('load', () => {
    setTimeout(() => {
        loadingScreen.style.display = 'none';
        mainContent.style.display = 'block';
        fetchAnime();
    }, 2000); // Simulate loading time
});

// Fetch anime from Firestore
function fetchAnime() {
    animeGrid.innerHTML = '<div class="loading">Loading your anime...</div>';
    
    let query = db.collection('anime');
    
    // Apply filter if not 'all'
    if (currentFilter !== 'all') {
        query = query.where('status', '==', currentFilter);
    }
    
    query.onSnapshot((snapshot) => {
        animeGrid.innerHTML = '';
        
        if (snapshot.empty) {
            animeGrid.innerHTML = '<div class="no-results">No anime found. Add some!</div>';
            return;
        }
        
        snapshot.docs.forEach(doc => {
            const anime = doc.data();
            anime.id = doc.id;
            
            // Apply search filter
            if (currentSearchTerm && 
                !anime.title.toLowerCase().includes(currentSearchTerm.toLowerCase())) {
                return;
            }
            
            renderAnimeCard(anime);
        });
    }, (error) => {
        console.error("Error fetching anime: ", error);
        animeGrid.innerHTML = '<div class="error">Error loading anime. Please refresh.</div>';
    });
}

// Render anime card
function renderAnimeCard(anime) {
    const animeCard = document.createElement('div');
    animeCard.className = 'anime-card';
    
    // Status class for styling
    const statusClass = `status-${anime.status}`;
    
    animeCard.innerHTML = `
        <div class="anime-image-container">
            <img src="${anime.imageUrl}" alt="${anime.title}" class="anime-image">
            ${anime.youtubeUrl ? '<i class="fas fa-play play-icon"></i>' : ''}
        </div>
        <div class="anime-info">
            <div class="anime-title" title="${anime.title}">${anime.title}</div>
            <div class="anime-status ${statusClass}">${getStatusText(anime.status)}</div>
            ${anime.episodes ? `<div class="anime-episodes">Episodes: ${anime.episodes}</div>` : ''}
            ${anime.rating ? `<div class="anime-rating">Rating: ${anime.rating}/10</div>` : ''}
            <div class="anime-actions">
                <button class="edit-btn" data-id="${anime.id}"><i class="fas fa-edit"></i> Edit</button>
                <button class="delete-btn" data-id="${anime.id}"><i class="fas fa-trash"></i> Delete</button>
            </div>
        </div>
    `;
    
    animeGrid.appendChild(animeCard);
    
    // Add click event for YouTube video if available
    if (anime.youtubeUrl) {
        const image = animeCard.querySelector('.anime-image');
        image.addEventListener('click', () => {
            openVideoModal(anime.youtubeUrl);
        });
    }
    
    // Add edit and delete event listeners
    animeCard.querySelector('.edit-btn').addEventListener('click', () => editAnime(anime));
    animeCard.querySelector('.delete-btn').addEventListener('click', () => deleteAnime(anime.id));
}

// Get status text for display
function getStatusText(status) {
    const statusMap = {
        'watching': 'Currently Watching',
        'completed': 'Completed',
        'dropped': 'Dropped',
        'planned': 'Plan to Watch'
    };
    return statusMap[status] || status;
}

// Open video modal
function openVideoModal(youtubeUrl) {
    const videoId = extractVideoId(youtubeUrl);
    const videoContainer = document.getElementById('videoContainer');
    
    if (videoId) {
        videoContainer.innerHTML = `
            <iframe width="560" height="315" 
                src="https://www.youtube.com/embed/${videoId}?autoplay=1" 
                frameborder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowfullscreen>
            </iframe>
        `;
        videoModal.style.display = 'block';
    } else {
        alert('Invalid YouTube URL');
    }
}

// Extract YouTube video ID from URL
function extractVideoId(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

// Add new anime
addNewBtn.addEventListener('click', () => {
    editingAnimeId = null;
    document.getElementById('modalTitle').textContent = 'Add New Anime';
    animeForm.reset();
    document.getElementById('animeId').value = '';
    animeModal.style.display = 'block';
});

// Edit anime
function editAnime(anime) {
    editingAnimeId = anime.id;
    document.getElementById('modalTitle').textContent = 'Edit Anime';
    document.getElementById('animeId').value = anime.id;
    document.getElementById('title').value = anime.title;
    document.getElementById('imageUrl').value = anime.imageUrl;
    document.getElementById('youtubeUrl').value = anime.youtubeUrl || '';
    document.getElementById('status').value = anime.status;
    document.getElementById('episodes').value = anime.episodes || '';
    document.getElementById('rating').value = anime.rating || '';
    document.getElementById('notes').value = anime.notes || '';
    animeModal.style.display = 'block';
}

// Save anime (add or edit)
animeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const animeData = {
        title: document.getElementById('title').value,
        imageUrl: document.getElementById('imageUrl').value,
        youtubeUrl: document.getElementById('youtubeUrl').value || null,
        status: document.getElementById('status').value,
        episodes: document.getElementById('episodes').value || 0,
        rating: document.getElementById('rating').value || null,
        notes: document.getElementById('notes').value || '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    
    if (editingAnimeId) {
        // Update existing anime
        db.collection('anime').doc(editingAnimeId).update(animeData)
            .then(() => {
                animeModal.style.display = 'none';
            })
            .catch(error => {
                console.error("Error updating anime: ", error);
                alert('Error updating anime. Please try again.');
            });
    } else {
        // Add new anime
        db.collection('anime').add(animeData)
            .then(() => {
                animeModal.style.display = 'none';
            })
            .catch(error => {
                console.error("Error adding anime: ", error);
                alert('Error adding anime. Please try again.');
            });
    }
});

// Delete anime
function deleteAnime(animeId) {
    if (confirm('Are you sure you want to delete this anime?')) {
        db.collection('anime').doc(animeId).delete()
            .catch(error => {
                console.error("Error deleting anime: ", error);
                alert('Error deleting anime. Please try again.');
            });
    }
}

// Filter anime
filterButtons.forEach(button => {
    button.addEventListener('click', () => {
        // Remove active class from all buttons
        filterButtons.forEach(btn => btn.classList.remove('active'));
        
        // Add active class to clicked button
        button.classList.add('active');
        
        // Set current filter
        currentFilter = button.dataset.filter;
        
        // Fetch anime with new filter
        fetchAnime();
    });
});

// Search anime
searchButton.addEventListener('click', () => {
    currentSearchTerm = searchInput.value.trim();
    fetchAnime();
});

searchInput.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') {
        currentSearchTerm = searchInput.value.trim();
        fetchAnime();
    }
});

// Close modals
closeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        animeModal.style.display = 'none';
        videoModal.style.display = 'none';
        document.getElementById('videoContainer').innerHTML = '';
    });
});

// Close modals when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === animeModal) {
        animeModal.style.display = 'none';
    }
    if (e.target === videoModal) {
        videoModal.style.display = 'none';
        document.getElementById('videoContainer').innerHTML = '';
    }
});