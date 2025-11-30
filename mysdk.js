// mysdk.js - Analytics Tracking SDK with Firebase Integration & Chat Widget & Tutorial Agent
(function () {
  "use strict";

  // Firebase Configuration - Set via init()
  let FIREBASE_CONFIG = null;

  // Collection name for storing events
  const COLLECTION_NAME = "tracking_events";
  const CHAT_COLLECTION = "chat_messages";

  // Firebase state
  let firebaseLoaded = false;
  let firebaseDb = null;
  let eventQueue = [];

  // Chat widget state
  let chatWidget = null;
  let chatOpen = false;
  let chatMessages = [];

  // Tutorial state
  let tutorialActive = false;
  let tutorialSteps = [];
  let currentStepIndex = 0;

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

  // Save chat message to Firebase
  async function saveChatMessage(message, isUser = true) {
    if (!firebaseDb) return;

    try {
      await firebaseDb.collection(CHAT_COLLECTION).add({
        message: message,
        is_user: isUser,
        session_id: MySDK.sessionId || "",
        project_key: MySDK.projectKey || "",
        page_url: window.location.href,
        timestamp: Date.now(),
        created_at: firebase.firestore.FieldValue.serverTimestamp(),
      });
    } catch (error) {
      console.error("Failed to save chat message:", error);
    }
  }

  // Generate a simple session ID
  function generateSessionId() {
    return "sess_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  }

  // ==================== TUTORIAL AGENT ====================

  function injectTutorialStyles() {
    if (document.getElementById("mysdk-tutorial-styles")) return;

    const styles = `
      /* Tutorial Overlay */
      #mysdk-tutorial-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 999990;
        pointer-events: none;
      }

      #mysdk-tutorial-overlay.active {
        pointer-events: auto;
      }

      /* Spotlight overlay using box-shadow */
      .mysdk-spotlight {
        position: fixed;
        z-index: 999991;
        border-radius: 8px;
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.75);
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        pointer-events: none;
      }

      /* Highlight ring around element */
      .mysdk-highlight-ring {
        position: fixed;
        z-index: 999992;
        border: 3px solid #667eea;
        border-radius: 10px;
        box-shadow: 0 0 20px rgba(102, 126, 234, 0.5);
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        pointer-events: none;
        animation: mysdk-ring-pulse 2s infinite;
      }

      @keyframes mysdk-ring-pulse {
        0%, 100% { box-shadow: 0 0 20px rgba(102, 126, 234, 0.5); }
        50% { box-shadow: 0 0 35px rgba(102, 126, 234, 0.8); }
      }

      /* Tooltip */
      .mysdk-tutorial-tooltip {
        position: fixed;
        z-index: 999995;
        background: white;
        border-radius: 16px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
        max-width: 340px;
        min-width: 280px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        animation: mysdk-tooltip-enter 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        overflow: hidden;
      }

      @keyframes mysdk-tooltip-enter {
        from {
          opacity: 0;
          transform: translateY(10px) scale(0.95);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }

      .mysdk-tooltip-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 16px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .mysdk-tooltip-step {
        font-size: 12px;
        opacity: 0.9;
        background: rgba(255,255,255,0.2);
        padding: 4px 10px;
        border-radius: 20px;
      }

      .mysdk-tooltip-title {
        font-size: 15px;
        font-weight: 600;
        margin: 0;
      }

      .mysdk-tooltip-content {
        padding: 20px;
      }

      .mysdk-tooltip-icon {
        font-size: 32px;
        margin-bottom: 12px;
      }

      .mysdk-tooltip-element-type {
        display: inline-block;
        background: #f0f4ff;
        color: #667eea;
        font-size: 11px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 20px;
        margin-bottom: 10px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .mysdk-tooltip-desc {
        font-size: 14px;
        line-height: 1.6;
        color: #4b5563;
        margin: 0;
      }

      .mysdk-tooltip-footer {
        display: flex;
        gap: 10px;
        padding: 16px 20px;
        border-top: 1px solid #e5e7eb;
        background: #f9fafb;
      }

      .mysdk-tutorial-btn {
        flex: 1;
        padding: 10px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
        border: none;
        font-family: inherit;
      }

      .mysdk-tutorial-btn.primary {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
      }

      .mysdk-tutorial-btn.primary:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
      }

      .mysdk-tutorial-btn.secondary {
        background: white;
        color: #6b7280;
        border: 1px solid #e5e7eb;
      }

      .mysdk-tutorial-btn.secondary:hover {
        background: #f3f4f6;
      }

      .mysdk-tutorial-btn.skip {
        background: transparent;
        color: #9ca3af;
        flex: 0.5;
      }

      .mysdk-tutorial-btn.skip:hover {
        color: #6b7280;
      }

      /* Arrow */
      .mysdk-tooltip-arrow {
        position: absolute;
        width: 16px;
        height: 16px;
        background: white;
        transform: rotate(45deg);
        box-shadow: -3px -3px 5px rgba(0,0,0,0.04);
      }

      .mysdk-tooltip-arrow.top {
        bottom: -8px;
        left: 50%;
        margin-left: -8px;
      }

      .mysdk-tooltip-arrow.bottom {
        top: -8px;
        left: 50%;
        margin-left: -8px;
        box-shadow: none;
      }

      .mysdk-tooltip-arrow.left {
        right: -8px;
        top: 50%;
        margin-top: -8px;
      }

      .mysdk-tooltip-arrow.right {
        left: -8px;
        top: 50%;
        margin-top: -8px;
      }

      /* Progress bar */
      .mysdk-tutorial-progress {
        height: 4px;
        background: #e5e7eb;
        border-radius: 2px;
        margin: 0 20px 16px;
        overflow: hidden;
      }

      .mysdk-tutorial-progress-bar {
        height: 100%;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border-radius: 2px;
        transition: width 0.4s ease;
      }
    `;

    const styleSheet = document.createElement("style");
    styleSheet.id = "mysdk-tutorial-styles";
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
  }

  function detectPageElements() {
    const elements = [];
    const seen = new Set();

    // Find all interactive elements
    const selectors = [
      'button:not(#mysdk-chat-widget button)',
      'input:not(#mysdk-chat-widget input)',
      'select:not(#mysdk-chat-widget select)',
      'textarea:not(#mysdk-chat-widget textarea)',
      'a[href]',
      '[role="button"]',
      '[data-track]'
    ];

    const allElements = document.querySelectorAll(selectors.join(', '));

    allElements.forEach(el => {
      // Skip hidden elements
      if (el.offsetParent === null && el.style.display !== 'contents') return;
      if (el.closest('#mysdk-chat-widget')) return;
      if (el.closest('#mysdk-tutorial-overlay')) return;

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Create unique key to avoid duplicates
      const key = `${el.tagName}-${el.id || el.name || el.className}-${rect.top}-${rect.left}`;
      if (seen.has(key)) return;
      seen.add(key);

      const info = getElementInfo(el);
      if (info) {
        elements.push({ element: el, ...info });
      }
    });

    return elements;
  }

  function getElementInfo(el) {
    const tag = el.tagName.toLowerCase();
    const type = el.type?.toLowerCase() || '';
    const id = el.id || '';
    const name = el.name || '';
    const placeholder = el.placeholder || '';
    const text = el.innerText?.substring(0, 50) || el.value?.substring(0, 30) || '';
    const dataTrack = el.getAttribute('data-track') || '';
    const label = el.closest('label')?.innerText?.substring(0, 50) || 
                  document.querySelector(`label[for="${id}"]`)?.innerText?.substring(0, 50) || '';

    let icon = '🔘';
    let elementType = 'Element';
    let description = '';

    if (tag === 'button' || el.getAttribute('role') === 'button') {
      icon = '👆';
      elementType = 'Button';
      description = `This is a <strong>${text || 'button'}</strong> that performs an action when clicked. ${dataTrack ? `It's tracked as "${dataTrack}".` : ''}`;
    } else if (tag === 'input') {
      if (type === 'text' || type === 'email' || type === 'password' || type === 'tel' || type === 'url' || type === 'search') {
        icon = '✏️';
        elementType = type === 'email' ? 'Email Input' : type === 'password' ? 'Password Input' : 'Text Input';
        description = `This is a text field${label ? ` for <strong>${label}</strong>` : ''}. ${placeholder ? `Hint: "${placeholder}"` : 'Enter your text here.'}`;
      } else if (type === 'checkbox') {
        icon = '☑️';
        elementType = 'Checkbox';
        description = `This is a checkbox${label ? ` for <strong>${label}</strong>` : ''}. Click to toggle it on or off.`;
      } else if (type === 'radio') {
        icon = '🔘';
        elementType = 'Radio Button';
        description = `This is a radio option${label ? ` for <strong>${label}</strong>` : ''}. Select one option from the group.`;
      } else if (type === 'number' || type === 'range') {
        icon = '🔢';
        elementType = 'Number Input';
        description = `Enter a numeric value here${label ? ` for <strong>${label}</strong>` : ''}.`;
      } else if (type === 'date' || type === 'datetime-local' || type === 'time') {
        icon = '📅';
        elementType = 'Date/Time Picker';
        description = `Select a date or time${label ? ` for <strong>${label}</strong>` : ''}.`;
      } else if (type === 'file') {
        icon = '📁';
        elementType = 'File Upload';
        description = `Click to upload a file${label ? ` for <strong>${label}</strong>` : ''}.`;
      } else {
        icon = '📝';
        elementType = 'Input Field';
        description = `This is an input field${label ? ` for <strong>${label}</strong>` : ''}.`;
      }
    } else if (tag === 'select') {
      icon = '📋';
      elementType = 'Dropdown';
      description = `This is a dropdown menu${label ? ` for <strong>${label}</strong>` : ''}. Click to see available options.`;
    } else if (tag === 'textarea') {
      icon = '📝';
      elementType = 'Text Area';
      description = `This is a multi-line text field${label ? ` for <strong>${label}</strong>` : ''}. ${placeholder ? `Hint: "${placeholder}"` : 'Enter longer text here.'}`;
    } else if (tag === 'a') {
      icon = '🔗';
      elementType = 'Link';
      description = `This is a link${text ? ` labeled <strong>${text}</strong>` : ''}. Click to navigate.`;
    } else if (dataTrack) {
      icon = '📊';
      elementType = 'Tracked Element';
      description = `This element is tracked as <strong>"${dataTrack}"</strong>. Interactions are logged for analytics.`;
    } else {
      return null; // Skip unknown elements
    }

    return { icon, elementType, description, label: label || text || name || id || dataTrack };
  }

  function createTutorialOverlay() {
    // Remove existing
    const existing = document.getElementById('mysdk-tutorial-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'mysdk-tutorial-overlay';
    overlay.innerHTML = `
      <div class="mysdk-spotlight" id="mysdk-spotlight"></div>
      <div class="mysdk-highlight-ring" id="mysdk-highlight-ring"></div>
      <div class="mysdk-tutorial-tooltip" id="mysdk-tooltip"></div>
    `;

    document.body.appendChild(overlay);
    return overlay;
  }

  function positionTooltip(elementRect) {
    const tooltip = document.getElementById('mysdk-tooltip');
    const arrow = tooltip.querySelector('.mysdk-tooltip-arrow');
    
    const tooltipRect = tooltip.getBoundingClientRect();
    const padding = 20;
    const arrowSize = 8;

    let top, left;
    let arrowPosition = 'bottom';

    // Determine best position
    const spaceAbove = elementRect.top;
    const spaceBelow = window.innerHeight - elementRect.bottom;
    const spaceLeft = elementRect.left;
    const spaceRight = window.innerWidth - elementRect.right;

    if (spaceBelow > tooltipRect.height + padding + arrowSize) {
      // Position below
      top = elementRect.bottom + padding;
      left = elementRect.left + (elementRect.width / 2) - (tooltipRect.width / 2);
      arrowPosition = 'bottom';
    } else if (spaceAbove > tooltipRect.height + padding + arrowSize) {
      // Position above
      top = elementRect.top - tooltipRect.height - padding;
      left = elementRect.left + (elementRect.width / 2) - (tooltipRect.width / 2);
      arrowPosition = 'top';
    } else if (spaceRight > tooltipRect.width + padding + arrowSize) {
      // Position right
      top = elementRect.top + (elementRect.height / 2) - (tooltipRect.height / 2);
      left = elementRect.right + padding;
      arrowPosition = 'right';
    } else {
      // Position left
      top = elementRect.top + (elementRect.height / 2) - (tooltipRect.height / 2);
      left = elementRect.left - tooltipRect.width - padding;
      arrowPosition = 'left';
    }

    // Keep within viewport
    left = Math.max(10, Math.min(left, window.innerWidth - tooltipRect.width - 10));
    top = Math.max(10, Math.min(top, window.innerHeight - tooltipRect.height - 10));

    tooltip.style.top = `${top}px`;
    tooltip.style.left = `${left}px`;

    // Update arrow
    if (arrow) {
      arrow.className = `mysdk-tooltip-arrow ${arrowPosition}`;
    }
  }

  function showTutorialStep(index) {
    if (!tutorialActive || index < 0 || index >= tutorialSteps.length) {
      endTutorial();
      return;
    }

    currentStepIndex = index;
    const step = tutorialSteps[index];
    const element = step.element;
    const rect = element.getBoundingClientRect();
    const padding = 8;

    // Scroll element into view
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });

    setTimeout(() => {
      const newRect = element.getBoundingClientRect();

      // Update spotlight
      const spotlight = document.getElementById('mysdk-spotlight');
      spotlight.style.top = `${newRect.top - padding}px`;
      spotlight.style.left = `${newRect.left - padding}px`;
      spotlight.style.width = `${newRect.width + padding * 2}px`;
      spotlight.style.height = `${newRect.height + padding * 2}px`;

      // Update highlight ring
      const ring = document.getElementById('mysdk-highlight-ring');
      ring.style.top = `${newRect.top - padding - 3}px`;
      ring.style.left = `${newRect.left - padding - 3}px`;
      ring.style.width = `${newRect.width + padding * 2 + 6}px`;
      ring.style.height = `${newRect.height + padding * 2 + 6}px`;

      // Update tooltip
      const tooltip = document.getElementById('mysdk-tooltip');
      const progress = ((index + 1) / tutorialSteps.length) * 100;

      tooltip.innerHTML = `
        <div class="mysdk-tooltip-header">
          <span class="mysdk-tooltip-title">Site Tour</span>
          <span class="mysdk-tooltip-step">Step ${index + 1} of ${tutorialSteps.length}</span>
        </div>
        <div class="mysdk-tutorial-progress">
          <div class="mysdk-tutorial-progress-bar" style="width: ${progress}%"></div>
        </div>
        <div class="mysdk-tooltip-content">
          <div class="mysdk-tooltip-icon">${step.icon}</div>
          <span class="mysdk-tooltip-element-type">${step.elementType}</span>
          <p class="mysdk-tooltip-desc">${step.description}</p>
        </div>
        <div class="mysdk-tooltip-footer">
          <button class="mysdk-tutorial-btn skip" onclick="MySDK.endTutorial()">Skip</button>
          ${index > 0 ? '<button class="mysdk-tutorial-btn secondary" onclick="MySDK.prevTutorialStep()">Back</button>' : ''}
          <button class="mysdk-tutorial-btn primary" onclick="MySDK.nextTutorialStep()">
            ${index === tutorialSteps.length - 1 ? 'Finish' : 'Next →'}
          </button>
        </div>
        <div class="mysdk-tooltip-arrow bottom"></div>
      `;

      // Position tooltip
      positionTooltip(newRect);

      // Track step view
      MySDK.track('tutorial_step_viewed', { step: index + 1, element_type: step.elementType });
    }, 300);
  }

  function startTutorial() {
    if (tutorialActive) return;

    injectTutorialStyles();
    tutorialSteps = detectPageElements();

    if (tutorialSteps.length === 0) {
      addMessageToUI("I couldn't find any interactive elements on this page to guide you through. Try navigating to a page with forms or buttons!", false);
      return;
    }

    tutorialActive = true;
    currentStepIndex = 0;

    // Close chat window
    MySDK.closeChat();

    // Create overlay
    createTutorialOverlay();
    document.getElementById('mysdk-tutorial-overlay').classList.add('active');

    // Show first step
    showTutorialStep(0);

    // Track tutorial start
    MySDK.track('tutorial_started', { total_steps: tutorialSteps.length });

    console.log(`🎓 Tutorial started with ${tutorialSteps.length} steps`);
  }

  function endTutorial() {
    tutorialActive = false;
    currentStepIndex = 0;
    tutorialSteps = [];

    const overlay = document.getElementById('mysdk-tutorial-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      setTimeout(() => overlay.remove(), 300);
    }

    // Track tutorial end
    MySDK.track('tutorial_ended');

    console.log('🎓 Tutorial ended');
  }

  // ==================== CHAT WIDGET ====================

  function injectChatStyles() {
    const styles = `
      /* Chat Widget Container */
      #mysdk-chat-widget {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 999999;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      }

      /* Floating Button */
      #mysdk-chat-button {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border: none;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(102, 126, 234, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        outline: none;
      }

      #mysdk-chat-button:hover {
        transform: scale(1.1);
        box-shadow: 0 6px 30px rgba(102, 126, 234, 0.5);
      }

      #mysdk-chat-button svg {
        width: 28px;
        height: 28px;
        fill: white;
        transition: transform 0.3s ease;
      }

      #mysdk-chat-button.open svg {
        transform: rotate(45deg);
      }

      /* Chat Window */
      #mysdk-chat-window {
        position: absolute;
        bottom: 76px;
        right: 0;
        width: 380px;
        height: 520px;
        background: #fff;
        border-radius: 16px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        opacity: 0;
        visibility: hidden;
        transform: translateY(20px) scale(0.95);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      }

      #mysdk-chat-window.open {
        opacity: 1;
        visibility: visible;
        transform: translateY(0) scale(1);
      }

      /* Chat Header */
      .mysdk-chat-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 20px;
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .mysdk-chat-avatar {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
      }

      .mysdk-chat-info h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
      }

      .mysdk-chat-info p {
        margin: 4px 0 0;
        font-size: 12px;
        opacity: 0.85;
      }

      .mysdk-chat-status {
        display: inline-block;
        width: 8px;
        height: 8px;
        background: #4ade80;
        border-radius: 50%;
        margin-right: 6px;
        animation: pulse 2s infinite;
      }

      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }

      /* Chat Messages Area */
      .mysdk-chat-messages {
        flex: 1;
        padding: 16px;
        overflow-y: auto;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .mysdk-message {
        max-width: 85%;
        padding: 12px 16px;
        border-radius: 16px;
        font-size: 14px;
        line-height: 1.5;
        animation: fadeIn 0.3s ease;
      }

      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .mysdk-message.bot {
        background: white;
        color: #374151;
        align-self: flex-start;
        border-bottom-left-radius: 4px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      }

      .mysdk-message.user {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        align-self: flex-end;
        border-bottom-right-radius: 4px;
      }

      .mysdk-message-time {
        font-size: 10px;
        opacity: 0.6;
        margin-top: 4px;
      }

      /* Chat Input Area */
      .mysdk-chat-input {
        padding: 16px;
        background: white;
        border-top: 1px solid #e5e7eb;
        display: flex;
        gap: 10px;
        align-items: center;
      }

      .mysdk-chat-input input {
        flex: 1;
        padding: 12px 16px;
        border: 1px solid #e5e7eb;
        border-radius: 24px;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s, box-shadow 0.2s;
      }

      .mysdk-chat-input input:focus {
        border-color: #667eea;
        box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
      }

      .mysdk-chat-input input::placeholder {
        color: #9ca3af;
      }

      .mysdk-chat-send {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s, box-shadow 0.2s;
      }

      .mysdk-chat-send:hover {
        transform: scale(1.05);
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
      }

      .mysdk-chat-send:disabled {
        opacity: 0.5;
        cursor: not-allowed;
        transform: none;
      }

      .mysdk-chat-send svg {
        width: 20px;
        height: 20px;
        fill: white;
      }

      /* Typing indicator */
      .mysdk-typing {
        display: flex;
        gap: 4px;
        padding: 12px 16px;
        background: white;
        border-radius: 16px;
        border-bottom-left-radius: 4px;
        align-self: flex-start;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      }

      .mysdk-typing span {
        width: 8px;
        height: 8px;
        background: #9ca3af;
        border-radius: 50%;
        animation: typing 1.4s infinite;
      }

      .mysdk-typing span:nth-child(2) { animation-delay: 0.2s; }
      .mysdk-typing span:nth-child(3) { animation-delay: 0.4s; }

      @keyframes typing {
        0%, 60%, 100% { transform: translateY(0); }
        30% { transform: translateY(-6px); }
      }

      /* Mobile responsiveness */
      @media (max-width: 480px) {
        #mysdk-chat-window {
          width: calc(100vw - 32px);
          height: calc(100vh - 120px);
          right: -8px;
          bottom: 70px;
        }
      }
    `;

    const styleSheet = document.createElement("style");
    styleSheet.id = "mysdk-chat-styles";
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
  }

  function createChatWidget(config = {}) {
    const {
      title = "Chat Support",
      subtitle = "We typically reply within minutes",
      welcomeMessage = "Hi there! 👋 How can we help you today?<br><br>💡 <strong>Tip:</strong> Type <em>\"try agent\"</em> to start a guided tour of this page!",
      placeholder = "Type your message...",
      primaryColor = "#667eea",
    } = config;

    // Inject styles
    injectChatStyles();

    // Create widget HTML
    const widget = document.createElement("div");
    widget.id = "mysdk-chat-widget";
    widget.innerHTML = `
      <!-- Chat Window -->
      <div id="mysdk-chat-window">
        <div class="mysdk-chat-header">
          <div class="mysdk-chat-avatar">💬</div>
          <div class="mysdk-chat-info">
            <h3>${title}</h3>
            <p><span class="mysdk-chat-status"></span>${subtitle}</p>
          </div>
        </div>
        <div class="mysdk-chat-messages" id="mysdk-messages">
          <div class="mysdk-message bot">
            ${welcomeMessage}
          </div>
        </div>
        <div class="mysdk-chat-input">
          <input type="text" id="mysdk-input" placeholder="${placeholder}" autocomplete="off" />
          <button class="mysdk-chat-send" id="mysdk-send">
            <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
            </svg>
          </button>
        </div>
      </div>
      
      <!-- Floating Button -->
      <button id="mysdk-chat-button" aria-label="Open chat">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
        </svg>
      </button>
    `;

    document.body.appendChild(widget);
    chatWidget = widget;

    // Setup event listeners
    setupChatEvents();

    console.log("💬 Chat widget initialized");
  }

  function setupChatEvents() {
    const button = document.getElementById("mysdk-chat-button");
    const chatWindow = document.getElementById("mysdk-chat-window");
    const input = document.getElementById("mysdk-input");
    const sendBtn = document.getElementById("mysdk-send");

    // Toggle chat
    button.addEventListener("click", () => {
      chatOpen = !chatOpen;
      chatWindow.classList.toggle("open", chatOpen);
      button.classList.toggle("open", chatOpen);
      
      if (chatOpen) {
        input.focus();
        MySDK.track("chat_opened");
      } else {
        MySDK.track("chat_closed");
      }
    });

    // Send message on button click
    sendBtn.addEventListener("click", () => sendMessage());

    // Send message on Enter
    input.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        sendMessage();
      }
    });
  }

  function sendMessage() {
    const input = document.getElementById("mysdk-input");
    const messagesContainer = document.getElementById("mysdk-messages");
    const message = input.value.trim();

    if (!message) return;

    // Add user message
    addMessageToUI(message, true);
    input.value = "";

    // Save to Firebase
    saveChatMessage(message, true);

    // Track event
    MySDK.track("chat_message_sent", { message_length: message.length });

    // Check for "try agent" command
    if (message.toLowerCase().includes("try agent") || message.toLowerCase() === "tour" || message.toLowerCase() === "guide me") {
      setTimeout(() => {
        addMessageToUI("🎓 Starting the site tour! I'll guide you through all the interactive elements on this page.", false);
        setTimeout(() => {
          startTutorial();
        }, 1000);
      }, 500);
      return;
    }

    // Show typing indicator
    showTypingIndicator();

    // Simulate bot response (you can replace with actual bot logic or API call)
    setTimeout(() => {
      hideTypingIndicator();
      const botResponse = getBotResponse(message);
      addMessageToUI(botResponse, false);
      saveChatMessage(botResponse, false);
    }, 1000 + Math.random() * 1000);
  }

  function addMessageToUI(text, isUser) {
    const messagesContainer = document.getElementById("mysdk-messages");
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    const messageEl = document.createElement("div");
    messageEl.className = `mysdk-message ${isUser ? 'user' : 'bot'}`;
    messageEl.innerHTML = `
      ${text}
      <div class="mysdk-message-time">${time}</div>
    `;
    
    messagesContainer.appendChild(messageEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function showTypingIndicator() {
    const messagesContainer = document.getElementById("mysdk-messages");
    const typing = document.createElement("div");
    typing.className = "mysdk-typing";
    typing.id = "mysdk-typing";
    typing.innerHTML = "<span></span><span></span><span></span>";
    messagesContainer.appendChild(typing);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function hideTypingIndicator() {
    const typing = document.getElementById("mysdk-typing");
    if (typing) typing.remove();
  }

  function getBotResponse(userMessage) {
    // Simple keyword-based responses (replace with your bot logic or API)
    const lowerMessage = userMessage.toLowerCase();
    
    if (lowerMessage.includes("hello") || lowerMessage.includes("hi") || lowerMessage.includes("hey")) {
      return "Hello! 👋 Welcome! How can I assist you today?<br><br>💡 Type <em>\"try agent\"</em> for a guided tour!";
    }
    if (lowerMessage.includes("help")) {
      return "I'm here to help! You can:<br>• Ask questions about this page<br>• Type <em>\"try agent\"</em> for a guided tour<br>• Contact our support team";
    }
    if (lowerMessage.includes("price") || lowerMessage.includes("cost") || lowerMessage.includes("pricing")) {
      return "For pricing information, please visit our pricing page or contact our sales team. Is there anything specific you'd like to know?";
    }
    if (lowerMessage.includes("contact") || lowerMessage.includes("email") || lowerMessage.includes("phone")) {
      return "You can reach our team at support@example.com. We typically respond within 24 hours!";
    }
    if (lowerMessage.includes("thank")) {
      return "You're welcome! 😊 Is there anything else I can help you with?";
    }
    if (lowerMessage.includes("bye") || lowerMessage.includes("goodbye")) {
      return "Goodbye! Have a great day! Feel free to chat again anytime. 👋";
    }
    
    // Default response
    return "Thanks for your message! Our team will get back to you shortly.<br><br>💡 <strong>Tip:</strong> Type <em>\"try agent\"</em> for a guided tour of this page!";
  }

  // ==================== MAIN SDK CLASS ====================

  class MySDK {
    static projectKey = null;
    static sessionId = null;
    static initialized = false;
    static config = null;
    static chatEnabled = false;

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
  },
  chat: {
    enabled: true,
    title: "Support Chat",
    welcomeMessage: "Hi! How can we help?"
  }
});
        `);
        return;
      }

      console.log("🚀 MySDK initializing with key:", projectKey);

      this.projectKey = projectKey;
      this.sessionId = generateSessionId();
      this.config = options;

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

      // Initialize chat widget if enabled
      if (options.chat?.enabled !== false) {
        this.initChat(options.chat || {});
      }

      this.initialized = true;
      console.log("✅ MySDK initialized successfully");
    }

    // Initialize chat widget
    static initChat(config = {}) {
      if (chatWidget) {
        console.warn("Chat widget already initialized");
        return;
      }
      this.chatEnabled = true;
      createChatWidget(config);
    }

    // Open chat programmatically
    static openChat() {
      const chatWindow = document.getElementById("mysdk-chat-window");
      const button = document.getElementById("mysdk-chat-button");
      if (chatWindow && button) {
        chatOpen = true;
        chatWindow.classList.add("open");
        button.classList.add("open");
        document.getElementById("mysdk-input")?.focus();
      }
    }

    // Close chat programmatically
    static closeChat() {
      const chatWindow = document.getElementById("mysdk-chat-window");
      const button = document.getElementById("mysdk-chat-button");
      if (chatWindow && button) {
        chatOpen = false;
        chatWindow.classList.remove("open");
        button.classList.remove("open");
      }
    }

    // Tutorial methods
    static startTutorial() {
      startTutorial();
    }

    static endTutorial() {
      endTutorial();
    }

    static nextTutorialStep() {
      showTutorialStep(currentStepIndex + 1);
    }

    static prevTutorialStep() {
      showTutorialStep(currentStepIndex - 1);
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

        // Don't track clicks inside the chat widget or tutorial
        if (el.closest("#mysdk-chat-widget")) return;
        if (el.closest("#mysdk-tutorial-overlay")) return;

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

        // Don't track inputs inside the chat widget or tutorial
        if (el.closest("#mysdk-chat-widget")) return;
        if (el.closest("#mysdk-tutorial-overlay")) return;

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
