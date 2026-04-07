// Firebase configuration (Updated with new keys for inventox-10cc8)
const firebaseConfig = {
    apiKey: "AIzaSyBnuUzFW4bfv0ZXQhKiadUw_oKuSvkB1I4",
    authDomain: "inventox-10cc8.firebaseapp.com",
    databaseURL: "https://inventox-10cc8-default-rtdb.firebaseio.com",
    projectId: "inventox-10cc8",
    storageBucket: "inventox-10cc8.firebasestorage.app",
    messagingSenderId: "1088130322318",
    appId: "1:1088130322318:web:0d733cb19d85ac61179edf",
    measurementId: "G-0EBJVKFBF2"
};

// Initialize Firebase using the Compat SDK (as expected by the rest of the application)
if (firebaseConfig.apiKey !== "YOUR_API_KEY_HERE") {
    firebase.initializeApp(firebaseConfig);
}

// Global Firebase services for the rest of the app to use
let db = null;
let auth = null;

if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
    db = firebase.firestore();
    auth = firebase.auth();
} else {
    console.error("Firebase is not initialized or configured.");
}