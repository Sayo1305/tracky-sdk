// mysdk.js - Analytics Tracking SDK with Firebase Integration
(function () {
  "use strict";

  // Firebase Configuration - Set via init()
  let FIREBASE_CONFIG = null;

  // Collection name for storing events
  const COLLECTION_NAME = "tracking_events";

  // Firebase state
  let firebaseLoaded = false;
  let firebaseDb = null;
  let eventQueue = [];

  // Load Firebase SDK from CDN
  function loadFirebaseSDK() {
    return new Promise((resolve, reject) => {
      if (firebaseLoaded) {
        resolve();
        return;
      }

      // Load Firebase App first
      const appScript = document.createElement("script");
      appScript.src = "https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js";
      appScript.async = true;

      appScript.onload = () => {
        // Then load Firestore
        const firestoreScript = document.createElement("script");
        firestoreScript.src = "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js";
        firestoreScript.async = true;

        firestoreScript.onload = () => {
          firebaseLoaded = true;
          initializeFirebase();
          resolve();
        };

        firestoreScript.onerror = () => {
          reject(new Error("Failed to load Firebase Firestore SDK"));
        };

        document.head.appendChild(firestoreScript);
      };

      appScript.onerror = () => {
        reject(new Error("Failed to load Firebase App SDK"));
      };

      document.head.appendChild(appScript);
    });
  }

  // Initialize Firebase
  function initializeFirebase() {
    if (typeof firebase === "undefined") {
      console.error("Firebase SDK not loaded");
      return;
    }

    try {
      // Check if Firebase is already initialized
      if (!firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }

      firebaseDb = firebase.firestore();
      console.log("🔥 Firebase Firestore initialized");

      // Process queued events
      processEventQueue();
    } catch (error) {
      console.error("❌ Failed to initialize Firebase:", error);
    }
  }

  // Process any events that were queued before Firebase loaded
  function processEventQueue() {
    while (eventQueue.length > 0) {
      const event = eventQueue.shift();
      saveToFirebase(event);
    }
  }

  // Save event to Firebase Firestore
  async function saveToFirebase(data) {
    if (!firebaseDb) {
      eventQueue.push(data);
      return;
    }

    try {
      // Prepare document data
      const eventDoc = {
        event_type: data.type || "unknown",
        tag: data.tag || "",
        element_id: data.id || "",
        classes: data.classes || "",
        track_name: data.track_name || "",
        text: data.text || "",
        page_url: data.page || "",
        timestamp: data.timestamp,
        created_at: firebase.firestore.FieldValue.serverTimestamp(),
        input_name: data.name || "",
        input_value: String(data.value ?? ""),
        input_type: data.input_type || "",
        project_key: MySDK.projectKey || "",
        user_agent: navigator.userAgent || "",
        screen_width: window.innerWidth,
        screen_height: window.innerHeight,
        referrer: document.referrer || "",
        session_id: MySDK.sessionId || "",
      };

      const docRef = await firebaseDb.collection(COLLECTION_NAME).add(eventDoc);
      console.log("✅ Event saved to Firebase:", docRef.id);
    } catch (error) {
      console.error("❌ Failed to save event to Firebase:", error.message);

      // Check for common errors
      if (error.code === "permission-denied") {
        console.error(`
📋 Firebase Setup Required:
1. Go to Firebase Console: https://console.firebase.google.com
2. Select your project
3. Go to Firestore Database → Rules
4. Update rules to allow writes:

   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /tracking_events/{document=**} {
         allow read, write: if true;
       }
     }
   }

⚠️  For production, use more restrictive rules!
        `);
      }

      if (error.code === "invalid-argument" || error.message.includes("apiKey")) {
        console.error(`
📋 Firebase Configuration Required:
Update FIREBASE_CONFIG in mysdk.js with your Firebase project settings.

1. Go to Firebase Console: https://console.firebase.google.com
2. Select your project → Project Settings → General
3. Scroll to "Your apps" → Web app
4. Copy the firebaseConfig object
        `);
      }
    }
  }

  // Generate a simple session ID
  function generateSessionId() {
    return "sess_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  }

  // Main SDK Class
  class MySDK {
    static projectKey = null;
    static sessionId = null;
    static initialized = false;
    static config = null;

    static async init(projectKey, options = {}) {
      if (this.initialized) {
        console.warn("MySDK already initialized");
        return;
      }

      // Firebase config is required
      if (!options.firebaseConfig) {
        console.error("❌ MySDK requires firebaseConfig in options");
        console.error(`
📋 Usage:
MySDK.init('your-project-key', {
  firebaseConfig: {
    apiKey: "your-api-key",
    authDomain: "your-project.firebaseapp.com",
    projectId: "your-project-id",
    storageBucket: "your-project.appspot.com",
    messagingSenderId: "your-sender-id",
    appId: "your-app-id"
  }
});
        `);
        return;
      }

      console.log("🚀 MySDK initializing with key:", projectKey);

      this.projectKey = projectKey;
      this.sessionId = generateSessionId();

      // Set Firebase config from options
      FIREBASE_CONFIG = options.firebaseConfig;

      // Load Firebase SDK
      try {
        await loadFirebaseSDK();
        console.log("✅ Firebase SDK loaded successfully");
      } catch (error) {
        console.error("❌ Failed to load Firebase SDK:", error);
      }

      this.startClickTracking();
      this.startInputTracking();
      this.trackPageView();

      this.initialized = true;
      console.log("✅ MySDK initialized successfully");
    }

    // Track page views
    static trackPageView() {
      const event = {
        type: "page_view",
        tag: "PAGE",
        id: null,
        classes: null,
        track_name: document.title,
        text: null,
        page: window.location.href,
        timestamp: Date.now(),
      };

      this.send(event);

      // Track navigation changes (for SPAs)
      window.addEventListener("popstate", () => {
        this.send({
          ...event,
          page: window.location.href,
          timestamp: Date.now(),
        });
      });
    }

    // Track all clicks on buttons, divs, links etc.
    static startClickTracking() {
      document.addEventListener("click", (e) => {
        const el = e.target;

        const event = {
          type: "click",
          tag: el.tagName,
          id: el.id || null,
          classes: el.className || null,
          track_name: el.getAttribute("data-track") || null,
          text: el.innerText?.substring(0, 50) || null,
          page: window.location.href,
          timestamp: Date.now(),
        };

        this.send(event);
      });
    }

    // Track radio buttons, checkboxes, dropdowns, text input
    static startInputTracking() {
      document.addEventListener("change", (e) => {
        const el = e.target;

        const event = {
          type: "input_change",
          tag: el.tagName,
          id: el.id || null,
          name: el.name || null,
          value: el.type === "checkbox" ? el.checked : el.value,
          input_type: el.type || null,
          track_name: el.getAttribute("data-track") || null,
          page: window.location.href,
          timestamp: Date.now(),
        };

        this.send(event);
      });
    }

    // Custom event tracking
    static track(eventName, properties = {}) {
      const event = {
        type: "custom",
        tag: "CUSTOM",
        id: null,
        classes: null,
        track_name: eventName,
        text: JSON.stringify(properties).substring(0, 50),
        page: window.location.href,
        timestamp: Date.now(),
        ...properties,
      };

      this.send(event);
    }

    // Identify user
    static identify(userId, traits = {}) {
      this.userId = userId;
      this.userTraits = traits;

      this.track("user_identified", {
        user_id: userId,
        ...traits,
      });
    }

    // Send event to Firebase
    static send(data) {
      console.log("📦 Event Tracked:", data);
      saveToFirebase(data);
    }
  }

  // Expose SDK globally
  window.MySDK = MySDK;
})();
