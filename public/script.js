import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, deleteDoc, doc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "API_KEY",
  authDomain: "AUTH_DOMAIN",
  projectId: "projectId",
  storageBucket: "storageBucket",
  messagingSenderId: "messagingSenderId",
  appId: "appId"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


// --- Authentication Logic ---
const authMsg = document.getElementById('auth-message');

// Register new user
document.getElementById('registerBtn').addEventListener('click', async () => { 
    try { 
        await createUserWithEmailAndPassword(auth, document.getElementById('email').value, document.getElementById('password').value); 
        authMsg.innerText = "Logging in..."; 
        authMsg.style.color = "green"; 
    } catch(e) { 
        authMsg.innerText = e.message; 
        authMsg.style.color = "red"; 
    } 
});

// Login existing user
document.getElementById('loginBtn').addEventListener('click', async () => { 
    try { 
        await signInWithEmailAndPassword(auth, document.getElementById('email').value, document.getElementById('password').value); 
    } catch(e) { 
        authMsg.innerText = "Invalid credentials"; 
        authMsg.style.color = "red"; 
    } 
});

document.getElementById('logoutBtn').addEventListener('click', () => { 
    signOut(auth); 
    location.reload(); 
});

// Monitor Auth State
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User logged in: Show app, hide auth
        document.getElementById('auth-page').style.display = 'none';
        document.getElementById('main-app').style.display = 'block';
        
        // Personalize Greeting
        const name = user.email.split('@')[0];
        const fmtName = name.charAt(0).toUpperCase() + name.slice(1);
        
        document.getElementById('userGreeting').innerText = `Hello, ${fmtName}!`;
        document.getElementById('profileName').innerText = fmtName;
        document.getElementById('profileEmail').innerText = user.email;
        document.getElementById('profileImg').src = `https://ui-avatars.com/api/?name=${fmtName}&background=5C59E8&color=fff`;
        
        loadData();
        renderClubs();
    } else {
        // No user: Show login
        document.getElementById('main-app').style.display = 'none';
        document.getElementById('auth-page').style.display = 'flex';
    }
});


// --- Data Loading Functions ---

function loadData() {
    loadCollection('notices', 'notices-list', renderNotice);
    loadCollection('notes', 'notes-list', renderNote);
    loadCollection('events', 'events-list', renderEvent);
    loadCollection('seniors', 'seniors-list', renderSenior);
    loadMarketplace(); // Market has specific logic
}

function loadMarketplace() {
    onSnapshot(query(collection(db, 'marketplace'), orderBy("createdAt", "desc")), (snap) => {
        const myList = document.getElementById('my-market-list');
        const pubList = document.getElementById('public-market-list');
        
        myList.innerHTML = ""; 
        pubList.innerHTML = "";
        
        let hasMyItems = false;

        // Render DB items
        snap.forEach(d => {
            const data = d.data();
            const id = d.id;
            const itemHTML = renderMarketItem(id, data);
            
            if (data.author === auth.currentUser.email) {
                myList.innerHTML += itemHTML;
                hasMyItems = true;
            } else {
                pubList.innerHTML += itemHTML;
            }
        });

        // Add static demo items to public list
        demoProducts.forEach(p => {
            pubList.innerHTML += `
            <div class="market-card">
                <img src="${p.img}" class="market-img">
                <div class="market-info">
                    <div class="market-title">${p.name}</div>
                    <div class="market-price">${p.price}</div>
                    <p style="font-size:0.75rem; color:#888; flex:1;">Contact: Demo User</p>
                    <button class="buy-btn" onclick="buyItem(this, 'Demo')">Buy / Contact</button>
                </div>
            </div>`;
        });

        if (!hasMyItems) {
            myList.innerHTML = `<p style="color:#aaa; font-size:0.9rem; grid-column:1/-1; text-align:center;">You haven't listed anything.</p>`;
        }
    });
}

function loadCollection(col, listId, fn) {
    onSnapshot(query(collection(db, col), orderBy("createdAt", "desc")), (snap) => {
        const list = document.getElementById(listId); 
        list.innerHTML = "";
        
        if(snap.empty){ 
            list.innerHTML = "<p style='text-align:center;color:#ccc;'>Nothing yet.</p>"; 
            return; 
        }
        snap.forEach(d => list.innerHTML += fn(d.id, d.data()));
    });
}


// --- HTML Renderers ---

const renderNotice = (id, d) => `
    <div class="notice-card">
        <div class="header-split">
            <span style="background:#FFEcec;color:red;padding:2px 8px;border-radius:4px;font-size:0.7rem;">New</span>
            <small style="color:#aaa">${d.createdAt?.seconds ? new Date(d.createdAt.seconds*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : 'Just now'}</small>
        </div>
        <h4 style="margin:8px 0 4px;">${d.title}</h4>
        <p style="font-size:0.85rem;color:#555;">${d.desc}</p>
        ${d.author === auth.currentUser?.email ? `<div style="text-align:right;"><small style="color:red;cursor:pointer;" onclick="deleteItem('notices','${id}')">Delete</small></div>`:''}
    </div>`;

const renderNote = (id, d) => `
    <div class="subject-card" style="display:flex;align-items:center;gap:15px;background:var(--white);padding:15px;border-radius:16px;margin-bottom:15px;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
        <div style="width:40px;height:40px;background:#EEF0FF;color:#5C59E8;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">
            <i class="ri-file-text-line"></i>
        </div>
        <div style="flex:1;">
            <h4 style="margin:0;font-size:0.95rem;">${d.subject}</h4>
            <p style="margin:0;font-size:0.75rem;color:#aaa;">${d.author?d.author.split('@')[0]:'User'}</p>
        </div>
        <a href="${d.link}" target="_blank" style="color:#5C59E8;font-size:1.4rem;"><i class="ri-download-cloud-2-line"></i></a>
    </div>`;

const renderEvent = (id, d) => `
    <div class="event-card">
        <span style="background:#EEF0FF;color:#5C59E8;padding:4px 10px;border-radius:20px;font-size:0.7rem;">${d.tag}</span>
        <h4 style="margin-top:10px;">${d.title}</h4>
        <p style="color:#777;font-size:0.85rem;"><i class="ri-calendar-line"></i> ${d.dateStr}</p>
        <button class="app-btn-primary" style="padding:10px;margin-top:10px;width:100%;" onclick="alert('Registered!')">Register</button>
    </div>`;

const renderSenior = (id, d) => `
    <div class="senior-card" style="display:flex;align-items:center;gap:15px;">
        <div style="width:40px;height:40px;background:#5C59E8;color:white;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;">${d.name.charAt(0)}</div>
        <div style="flex:1;">
            <h4 style="margin:0;font-size:0.95rem;">${d.name}</h4>
            <p style="margin:0;font-size:0.75rem;color:#aaa;">${d.skill}</p>
        </div>
        <a href="mailto:${d.contact}" style="background:#5C59E8;color:white;padding:5px 12px;border-radius:15px;text-decoration:none;font-size:0.8rem;">Contact</a>
        ${d.author === auth.currentUser?.email ? `<i class="ri-delete-bin-line" style="color:#ff4d4d;cursor:pointer;font-size:1.2rem;margin-left:10px;" onclick="deleteItem('seniors', '${id}')"></i>` : ''}
    </div>`;

const renderMarketItem = (id, d) => `
    <div class="market-card">
        <img src="${d.img || 'https://via.placeholder.com/150'}" class="market-img">
        <div class="market-info">
            <div class="market-title">${d.name}</div>
            <div class="market-price">${d.price}</div>
            <p style="font-size:0.75rem; color:#888; flex:1;">Contact: ${d.contact}</p>
            ${d.author === auth.currentUser?.email ? 
                `<button class="buy-btn" style="background:#FFEBEE; color:red;" onclick="deleteItem('marketplace','${id}')">Remove Item</button>` : 
                `<button class="buy-btn" onclick="buyItem(this, '${d.contact}')">Buy / Contact</button>`
            }
        </div>
    </div>`;


// --- Actions (Add/Delete) ---

async function addItem(c, d){ 
    try {
        await addDoc(collection(db,c),{...d,createdAt:serverTimestamp(),author:auth.currentUser.email}); 
        alert("Added successfully!");
    } catch(e) {
        alert(e.message)
    } 
}

window.deleteItem = async(c,i) => { 
    if(confirm("Delete?")) await deleteDoc(doc(db,c,i)) 
};

window.buyItem = (btn, contact) => { 
    btn.innerText = "Request Sent!"; 
    btn.classList.add("requested"); 
    alert(`Seller Notified! Contact: ${contact}`); 
};

// Event Listeners for Forms
document.getElementById('postNoticeBtn').addEventListener('click', () => {
    addItem('notices', { title: document.getElementById('noticeTitle').value, desc: document.getElementById('noticeDesc').value });
    document.getElementById('notice-form').classList.add('hidden')
});

document.getElementById('postNoteBtn').addEventListener('click', () => {
    addItem('notes', { subject: document.getElementById('noteSubject').value, link: document.getElementById('noteLink').value });
    document.getElementById('note-form').classList.add('hidden')
});

document.getElementById('postEventBtn').addEventListener('click', () => {
    addItem('events', { title: document.getElementById('eventTitle').value, dateStr: document.getElementById('eventDate').value, tag: document.getElementById('eventTag').value });
    document.getElementById('event-form').classList.add('hidden')
});

document.getElementById('postSeniorBtn').addEventListener('click', () => {
    addItem('seniors', { name: document.getElementById('seniorName').value, skill: document.getElementById('seniorSkill').value, contact: document.getElementById('seniorContact').value });
    document.getElementById('senior-form').classList.add('hidden')
});

document.getElementById('postProdBtn').addEventListener('click', () => {
    addItem('marketplace', { name: document.getElementById('prodName').value, price: document.getElementById('prodPrice').value, img: document.getElementById('prodImg').value, contact: document.getElementById('prodContact').value });
    document.getElementById('market-form').classList.add('hidden')
});


// --- Demo Data ---

const demoProducts = [
    {name: "Engineering Drafter", price: "₹400", img: "https://m.media-amazon.com/images/I/317e6EoNSRL._AC_UF350,350_QL80_.jpg"},
    {name: "Electric Kettle", price: "₹650", img: "https://m.media-amazon.com/images/I/51Q11RNy8dL.jpg_BO30,255,255,255_UF900,850_SR1910,1000,0,C_PIRIOFOUR-medium,BottomLeft,30,-20_ZJPHNwYW4gZm9yZWdyb3VuZD0iIzU2NTk1OSIgZm9udD0iQW1hem9uRW1iZXIgNTAiID43OCwxMjc8L3NwYW4+,500,900,420,420,0,0_QL100_.jpg"},
    {name: "Cycle (Hero)", price: "₹2500", img: "https://m.media-amazon.com/images/I/81z8DX395dL._SL1500_.jpg"}
];

const clubsData = [
    {name:"Cymous",img:"https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400",desc:"Coding Society"},
    {name:"Phoenix",img:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSkVxbFJZNUOzBKfiSKwGakK8er95BUA2ScvA&s",desc:"Dance Club"},
    {name:"Vignette",img:"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSIcUSEIETWsmYZznH4MxouPuHFt_LmJMJhHA&s",desc:"Photography"}
];

function renderClubs() { 
    const grid = document.getElementById('clubs-grid'); 
    grid.innerHTML = ""; 
    clubsData.forEach(c => { 
        const div = document.createElement('div'); 
        div.className = 'club-card'; 
        div.innerHTML = `<img src="${c.img}" class="club-img"><div class="club-info"><h4>${c.name}</h4><p>${c.desc}</p><button class="join-btn" onclick="toggleJoin(this)">Join Club</button></div>`; 
        grid.appendChild(div); 
    }); 
}

window.toggleJoin = (btn) => { 
    btn.innerText = btn.innerText==="Join Club"?"Requested":"Join Club"; 
    btn.classList.toggle("joined"); 
    if(btn.innerText==="Requested") alert("Request Sent!"); 
};


// --- Map Logic ---

let map, markers = [];

window.switchTab = (id) => {
    document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
    document.getElementById(id).style.display = 'block';
    
    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const idx = {'home-page':0,'market-page':1,'map-page':2,'notes-page':3,'profile-page':4};
    if(idx[id] !== undefined) document.querySelectorAll('.nav-item')[idx[id]].classList.add('active');
    
    // Fix map rendering issue when hidden
    if(id === 'map-page') setTimeout(initMap, 100);
};

function initMap(){ 
    if(map){ 
        map.invalidateSize(); 
        return; 
    } 
    map = L.map('googleMap').setView([26.9363,75.9235], 17); 
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map); 
    filterMap('all'); 
}

window.filterMap = (t) => { 
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active')); 
    event.target.classList.add('active'); 
    
    markers.forEach(m => map.removeLayer(m)); 
    markers = []; 
    
    const f = t === 'all' ? [
        {id:1,name:"Admission",type:"admin",lat:26.9363,lng:75.9235,desc:"Admin",img:"https://images.unsplash.com/photo-1554469384-e58fac16e23a?w=400"},
        {id:2,name:"BH-1",type:"hostel",lat:26.9355,lng:75.9245,desc:"Boys Hostel",img:"https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=400"},
        {id:3,name:"GH",type:"hostel",lat:26.9370,lng:75.9225,desc:"Girls Hostel",img:"https://images.unsplash.com/photo-1596276020587-8044fe049813?w=400"}
    ] : []; 
    
    const g = document.getElementById('location-grid'); 
    g.innerHTML = ""; 
    
    f.forEach(l => { 
        const m = L.marker([l.lat, l.lng]).addTo(map).bindPopup(`<b>${l.name}</b>`); 
        markers.push(m); 
        const d = document.createElement('div'); 
        d.className = 'loc-card'; 
        d.innerHTML = `<img src="${l.img}" class="loc-img"><div class="loc-info"><h4>${l.name}</h4><p>${l.desc}</p></div>`; 
        
        d.onclick = () => {
            map.flyTo([l.lat, l.lng], 19);
            m.openPopup();
            document.querySelector('.map-wrapper').scrollIntoView({behavior:'smooth'});
        }; 
        g.appendChild(d); 
    }); 
}

window.locateUser = () => { 
    if(!navigator.geolocation) return alert("No GPS"); 
    
    navigator.geolocation.getCurrentPosition(p => { 
        map.flyTo([p.coords.latitude, p.coords.longitude], 18); 
        L.circleMarker([p.coords.latitude, p.coords.longitude], {radius:8,fillColor:"#3388ff",color:"#fff",fillOpacity:1}).addTo(map).bindPopup("You").openPopup(); 
    }) 
};


// --- Theme & Extras ---

const themeToggle = document.getElementById('darkModeToggle');
const body = document.body;

const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
    body.classList.add('dark-mode');
    themeToggle.checked = true;
}

themeToggle.addEventListener('change', () => {
    if (themeToggle.checked) {
        body.classList.add('dark-mode');
        localStorage.setItem('theme', 'dark');
    } else {
        body.classList.remove('dark-mode');
        localStorage.setItem('theme', 'light');
    }
});