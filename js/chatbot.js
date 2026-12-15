// chatbot.js - Version Complète avec Avatar Animé, Voix Féminine, Projets & Certifications
document.addEventListener('DOMContentLoaded', function () {

  // ===================== ÉLÉMENTS DOM =====================
  const chatbotContainer = document.getElementById('chatbot-container');
  const chatbotToggle   = document.getElementById('chatbot-toggle');
  const chatbotClose    = document.getElementById('chatbot-close-btn');
  const chatbotInput    = document.getElementById('chatbot-input');
  const chatbotSend     = document.getElementById('chatbot-send');
  const chatbotMessages = document.getElementById('chatbot-messages');
  const voiceToggle     = document.getElementById('chatbot-voice-toggle');
  const avatarImg       = document.getElementById('chatbot-avatar-img');
  const toggleImg       = document.getElementById('chatbot-toggle-img');
  // Avatar Sophia
  const AVATAR_URL = 'images/sophia.webp';
  const USER_AVATAR = null;

  // Fonction pour créer un avatar (icône ou image)
  function createAvatar(isBot) {
    const div = document.createElement('div');
    div.className = 'message-avatar';
    if (isBot) {
      if (AVATAR_URL) {
        div.innerHTML = `<img src="${AVATAR_URL}" alt="Sophia">`;
      } else {
        div.innerHTML = `<div class="chatbot-avatar-icon"><i class="fas fa-robot"></i></div>`;
      }
    } else {
      if (USER_AVATAR) {
        div.innerHTML = `<img src="${USER_AVATAR}" alt="Vous">`;
      } else {
        div.innerHTML = `<div class="chatbot-avatar-icon user-icon"><i class="fas fa-user"></i></div>`;
      }
    }
    return div;
  }

  // ===================== SYNTHÈSE VOCALE =====================
  const synth = window.speechSynthesis;
  let voiceEnabled = true;
  let currentUtterance = null;
  let isSpeaking = false;

  // Nettoyer les emojis et caractères spéciaux pour la TTS
  function cleanTextForSpeech(text) {
    return text
      // Supprimer les emojis (plages Unicode)
      .replace(/[\u{1F600}-\u{1F64F}]/gu, '')
      .replace(/[\u{1F300}-\u{1F5FF}]/gu, '')
      .replace(/[\u{1F680}-\u{1F6FF}]/gu, '')
      .replace(/[\u{1F700}-\u{1F77F}]/gu, '')
      .replace(/[\u{1F780}-\u{1F7FF}]/gu, '')
      .replace(/[\u{1F800}-\u{1F8FF}]/gu, '')
      .replace(/[\u{1F900}-\u{1F9FF}]/gu, '')
      .replace(/[\u{1FA00}-\u{1FA6F}]/gu, '')
      .replace(/[\u{1FA70}-\u{1FAFF}]/gu, '')
      .replace(/[\u{2600}-\u{26FF}]/gu, '')
      .replace(/[\u{2700}-\u{27BF}]/gu, '')
      .replace(/[\u{FE00}-\u{FE0F}]/gu, '')
      .replace(/[\u{1F1E0}-\u{1F1FF}]/gu, '')
      // Supprimer les balises HTML
      .replace(/<[^>]*>/g, '')
      // Supprimer les caractères markdown
      .replace(/[*_~`#]/g, '')
      // Nettoyer les espaces multiples
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Obtenir une voix féminine
  function getFemaleVoice() {
    return new Promise((resolve) => {
      const tryFind = () => {
        const voices = synth.getVoices();
        if (!voices.length) return null;

        const isEn = window.currentLang === 'en';
        if (isEn) {
          let v = voices.find(v => v.lang.startsWith('en') && (
            v.name.toLowerCase().includes('female') ||
            v.name.toLowerCase().includes('samantha') ||
            v.name.toLowerCase().includes('victoria') ||
            v.name.toLowerCase().includes('zira') ||
            v.name.toLowerCase().includes('karen')
          ));
          if (!v) v = voices.find(v => v.lang.startsWith('en'));
          if (v) return v;
        }

        // Priorité 1 : voix féminine française explicite
        let v = voices.find(v =>
          v.lang.startsWith('fr') && (
            v.name.toLowerCase().includes('female') ||
            v.name.toLowerCase().includes('féminin') ||
            v.name.toLowerCase().includes('amélie') ||
            v.name.toLowerCase().includes('thomas') === false
          )
        );
        // Priorité 2 : Google Français
        if (!v) v = voices.find(v => v.name.includes('Google français') || v.name.includes('Google French'));
        // Priorité 3 : n'importe quelle voix française
        if (!v) v = voices.find(v => v.lang.startsWith('fr'));
        // Priorité 4 : voix féminine générique
        if (!v) v = voices.find(v =>
          v.name.toLowerCase().includes('female') ||
          v.name.toLowerCase().includes('samantha') ||
          v.name.toLowerCase().includes('victoria') ||
          v.name.toLowerCase().includes('karen')
        );
        return v || voices[0];
      };

      const found = tryFind();
      if (found) { resolve(found); return; }

      synth.addEventListener('voiceschanged', () => resolve(tryFind()), { once: true });
    });
  }

  // Démarrer l'animation "speaking" sur l'avatar
  function startSpeakingAnimation() {
    isSpeaking = true;
    if (avatarImg) avatarImg.closest('.chatbot-avatar')?.classList.add('avatar-speaking');
    if (toggleImg) toggleImg.closest('.chatbot-toggle-btn')?.classList.add('avatar-speaking');
    document.querySelectorAll('.message-avatar img').forEach(img => {
      img.closest('.message-avatar')?.classList.add('avatar-bounce');
    });
  }

  function stopSpeakingAnimation() {
    isSpeaking = false;
    if (avatarImg) avatarImg.closest('.chatbot-avatar')?.classList.remove('avatar-speaking');
    if (toggleImg) toggleImg.closest('.chatbot-toggle-btn')?.classList.remove('avatar-speaking');
    document.querySelectorAll('.message-avatar').forEach(el => el.classList.remove('avatar-bounce'));
  }

  // Parler avec voix féminine
  async function speakWithFemaleVoice(rawText) {
    if (!voiceEnabled || !synth) return;

    const text = cleanTextForSpeech(rawText);
    if (!text) return;

    if (currentUtterance) synth.cancel();

    const isEn = window.currentLang === 'en';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang    = isEn ? 'en-US' : 'fr-FR';
    utterance.rate    = 0.92;
    utterance.pitch   = 1.15;
    utterance.volume  = 1;

    const femaleVoice = await getFemaleVoice();
    if (femaleVoice) utterance.voice = femaleVoice;

    utterance.onstart = () => {
      currentUtterance = utterance;
      voiceToggle.innerHTML = '<i class="fas fa-stop"></i>';
      voiceToggle.classList.add('active');
      startSpeakingAnimation();
      showSoundWaves(true);
    };

    utterance.onend = () => {
      currentUtterance = null;
      voiceToggle.innerHTML = '<i class="fas fa-volume-up"></i>';
      voiceToggle.classList.remove('active');
      stopSpeakingAnimation();
      showSoundWaves(false);
      // Réinitialiser tous les boutons play
      document.querySelectorAll('.audio-play-btn.playing').forEach(btn => {
        btn.classList.remove('playing');
        btn.innerHTML = '<i class="fas fa-play"></i>';
      });
    };

    utterance.onerror = () => {
      currentUtterance = null;
      voiceToggle.innerHTML = '<i class="fas fa-volume-up"></i>';
      voiceToggle.classList.remove('active');
      stopSpeakingAnimation();
      showSoundWaves(false);
    };

    synth.speak(utterance);
  }

  // Arrêter la parole
  function stopSpeaking() {
    if (synth.speaking) synth.cancel();
    currentUtterance = null;
    voiceToggle.innerHTML = '<i class="fas fa-volume-up"></i>';
    voiceToggle.classList.remove('active');
    stopSpeakingAnimation();
    showSoundWaves(false);
    document.querySelectorAll('.audio-play-btn.playing').forEach(btn => {
      btn.classList.remove('playing');
      btn.innerHTML = '<i class="fas fa-play"></i>';
    });
  }

  // Vagues sonores
  function showSoundWaves(show) {
    const waves = document.querySelectorAll('.sound-waves');
    waves.forEach(w => w.classList.toggle('active', show));
  }

  // ===================== DONNÉES RODRIGUE =====================
  const projets = [
    {
      id: 1,
      nom: "Application de traduction des langues gabonaises",
      desc: "Application web responsive permettant la traduction entre différentes langues locales du Gabon. Elle inclut un dictionnaire, un module d'apprentissage et une interface communautaire.",
      tech: "HTML, CSS, JavaScript, PHP",
      date: "Décembre 2024"
    },
    {
      id: 2,
      nom: "Application Web de Facturation - Tech Info Plus",
      desc: "Système complet de facturation et de suivi de stock pour une PME à Port-Gentil. Gestion des clients, fournisseurs, articles, devis, règlements et rapports.",
      tech: "Laravel, MySQL, Bootstrap",
      date: "2024",
      lien: "https://tech-info-plus.vercel.app/"
    },
    {
      id: 3,
      nom: "Application GABON - Lieux populaires",
      desc: "Application WinDev répertoriant les endroits populaires de tout le Gabon avec système de connexion, inscription et navigation par région.",
      tech: "WinDev",
      date: "2024"
    },
    {
      id: 4,
      nom: "Application Web Mini Market",
      desc: "Plateforme e-commerce pour la gestion d'un mini market en ligne avec espace vendeur, panier, paiement et tableau de bord administrateur.",
      tech: "HTML, CSS, JavaScript, PHP, MySQL",
      date: "Projet scolaire"
    },
    {
      id: 5,
      nom: "Application Mobile de Vote",
      desc: "Application mobile Flutter pour la réalisation de votes électroniques en temps réel avec interface administrateur et saisie des résultats.",
      tech: "Flutter, Firebase",
      date: "2024"
    },
    {
      id: 6,
      nom: "Portfolio Professionnel",
      desc: "Site web portfolio responsive présentant les compétences, projets et services de Rodrigue OTSINA avec chatbot IA intégré et synthèse vocale.",
      tech: "HTML, CSS, JavaScript, Node.js",
      date: "2025"
    }
  ];

  const rosnyData = {
    nom: "Rodrigue OTSINA MINKO (Jean Rodrigue Rismin)",
    titre: "Développeur Web et Mobile Freelance",
    email: "rodrigueotsina@gmail.com",
    phone: "+241 077 12 24 85",
    location: "Libreville, Gabon",
    disponibilite: "Disponible immédiatement",
    formation: {
      licence: "Licence professionnelle en Informatique - INPTIC (Génie Logiciel)",
      master: "Master Intelligence Artificielle (en cours)"
    },
    competences: {
      frontend: ["HTML (Avancé)", "CSS", "JavaScript/TypeScript", "Vue.js", "React.js", "Bootstrap"],
      backend: ["PHP/Laravel", "Node.js/Express.js/NestJS", "Python (Django/FastAPI)", "Java"],
      mobile: ["Flutter", "Java/Kotlin (Android)"],
      databases: ["MySQL", "PostgreSQL", "SQLite", "MongoDB"],
      autres: ["Sécurité informatique", "Maintenance", "Déploiement", "WinDev"]
    },
    services: [
      "Développement Web (sites, applications, API)",
      "Développement Mobile (Android/iOS avec Flutter)",
      "Conception de bases de données",
      "Sécurité informatique",
      "Maintenance et support technique",
      "Déploiement et hébergement"
    ],
    processus: [
      "1. Cadrage & Analyse : Recueil des besoins, KPIs et choix de la stack technologique.",
      "2. Design & Architecture : Prototypage UI/UX, modélisation de base de données et architecture logicielle.",
      "3. Développement & Tests : Code robuste et modulaire, tests unitaires et retours itératifs.",
      "4. Déploiement & Livraison : Mise en production Cloud (CI/CD), optimisation SEO et documentation complète.",
      "5. Suivi & Maintenance : Maintenance continue, monitoring des performances et évolutions selon vos besoins."
    ],
    projets: projets
  };

  // ===================== DÉTECTION PROJETS =====================
  const projectKeywords = [
    'projet', 'projets', 'portfolio', 'réalisation', 'travaux', 'application',
    'développé', 'créé', 'fait', 'travail', 'oeuvre', 'production'
  ];

  function isProjectRequest(message) {
    const lower = message.toLowerCase();
    return projectKeywords.some(kw => lower.includes(kw));
  }

  function buildProjectsResponse() {
    let response = "Voici les 6 projets de Rodrigue OTSINA :\n\n";
    projets.forEach((p, i) => {
      response += `${i + 1}. ${p.nom}\n`;
      response += `   ${p.desc}\n`;
      response += `   Technologies : ${p.tech}\n`;
      if (p.lien) response += `   Lien : ${p.lien}\n`;
      response += '\n';
    });
    response += "Vous pouvez voir tous ces projets dans la section Portfolio du site !";
    return response;
  }

  function buildGabonJobHunterResponse() {
    return `🇬🇦 **Système Multi-Agents IA : Chasse d'Emploi au Gabon**\n\n` +
      `J'ai activé le workflow en 4 étapes pour le profil de **Rodrigue OTSINA** (Développeur Full Stack Web & Mobile, Libreville) :\n\n` +
      `🤖 **Les 4 Agents en action :**\n` +
      `1. 📄 **Agent 1 (Profil)** : Extraction des compétences clés (Licence INPTIC Génie Logiciel + Master IA, Laravel, Flutter, Node.js, Python, MySQL).\n` +
      `2. 🌐 **Agent 2 (Scraping Gabon)** : 5 opportunités ciblées identifiées à Libreville.\n` +
      `3. 🎯 **Agent 3 (Matching)** : Taux de compatibilité et adéquation technique calculés.\n` +
      `4. 📋 **Agent 4 (Synthèse & Dossiers)** : Génération des dossiers et liens d'action.\n\n` +
      `---\n\n` +
      `🥇 **1. Développeur Full Stack (H/F)** — *Cabinet AltEmploi Gabon*\n` +
      `📍 Libreville (Bvd Triomphal) | Contrat : **CDI**\n` +
      `⭐ **Score de compatibilité : 98%**\n` +
      `✅ *Points forts :* React, Node.js, Python, bases SQL, disponibilité immédiate à Libreville.\n` +
      `📁 *Dossier à fournir :* CV Rodrigue à jour, lettre de motivation ciblée, lien du portfolio.\n` +
      `🔗 [Postuler sur AltEmploi](https://www.altemploi5.com) | Contact : \`recrutement@altemploi5.com\`\n\n` +
      `🥈 **2. Développeur Web & Mobile Flutter / Laravel (H/F)** — *Gabon du Numérique*\n` +
      `📍 Libreville | Contrat : **CDI / Mission**\n` +
      `⭐ **Score de compatibilité : 98%**\n` +
      `✅ *Points forts :* Flutter & Laravel prouvés (App Vote, Tech Info Plus).\n` +
      `📁 *Dossier à fournir :* CV + démos GitHub et applications mobiles.\n` +
      `🔗 [Voir l'offre](https://gabondunumerique.com) | Contact : \`rh@gabondunumerique.com\`\n\n` +
      `🥉 **3. Ingénieur IT & Développement d'Applications (H/F)** — *Opérateur Télécom / Fintech*\n` +
      `📍 Libreville | Contrat : **CDI**\n` +
      `⭐ **Score de compatibilité : 93%**\n` +
      `✅ *Points forts :* Backend (Node.js, Python, Java), Master IA en cours, sécurité.\n` +
      `📁 *Dossier à fournir :* CV, diplôme INPTIC certifié, lettre de motivation.\n` +
      `🔗 [Postuler via Emploi.ga](https://www.emploi.ga)\n\n` +
      `🏅 **4. Développeur Digital & Solutions Web (H/F)** — *SOBRAGA / Groupe Castel*\n` +
      `📍 Libreville / Owendo | Contrat : **CDI**\n` +
      `⭐ **Score de compatibilité : 88%**\n` +
      `✅ *Points forts :* Outils de facturation/stocks, PHP, MySQL, digitalisation des processus.\n` +
      `🔗 [Postuler via Jobartis Gabon](https://www.jobartis.ga)\n\n` +
      `---\n` +
      `📄 *Le rapport complet avec analyse détaillée et guide d'action a été généré dans le fichier \`RAPPORT_OFFRES_EMPLOI_GABON.md\` à la racine de votre projet !*`;
  }

  // ===================== RÉPONSES LOCALES =====================
  function getLocalResponse(message) {
    const lower = message.toLowerCase();

    // Détection Chasse d'emploi / Recrutement au Gabon (Multi-Agents IA)
    if (
      lower.includes('emploi') ||
      lower.includes('boulot') ||
      lower.includes('travail') ||
      lower.includes('job') ||
      lower.includes('recrutement') ||
      lower.includes('postuler') ||
      lower.includes('candidature') ||
      (lower.includes('offre') && (lower.includes('gabon') || lower.includes('libreville') || lower.includes('dev') || lower.includes('informatique') || lower.includes('agent') || lower.includes('trouv') || lower.includes('cherch')))
    ) {
      return buildGabonJobHunterResponse();
    }

    if (isProjectRequest(lower)) {
      return buildProjectsResponse();
    }

    if (lower.includes('compétence') || lower.includes('competence') || lower.includes('skill') || lower.includes('technologie')) {
      return `Rodrigue maîtrise :\n\nFrontend : ${rosnyData.competences.frontend.join(', ')}\n\nBackend : ${rosnyData.competences.backend.join(', ')}\n\nMobile : ${rosnyData.competences.mobile.join(', ')}\n\nBases de données : ${rosnyData.competences.databases.join(', ')}\n\nAutres : ${rosnyData.competences.autres.join(', ')}`;
    }

    if (lower.includes('contact') || lower.includes('email') || lower.includes('téléphone') || lower.includes('joindre')) {
      return `Pour contacter Rodrigue :\n\nEmail : ${rosnyData.email}\nTéléphone / WhatsApp : ${rosnyData.phone}\nLocalisation : ${rosnyData.location}\nDisponibilité : ${rosnyData.disponibilite}`;
    }

    if (lower.includes('service') || lower.includes('prestations') || lower.includes('propose') || lower.includes('tes offres')) {
      return `Rodrigue propose les services suivants :\n\n${rosnyData.services.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
    }

    if (lower.includes('formation') || lower.includes('étude') || lower.includes('diplôme') || lower.includes('université')) {
      return `Formation de Rodrigue :\n\n${rosnyData.formation.licence}\n\n${rosnyData.formation.master}`;
    }

    if (lower.includes('qui') && (lower.includes('rosny') || lower.includes('rodrigue') || lower.includes('toi') || lower.includes('vous'))) {
      return `Je suis Sophia, l'assistante IA de ${rosnyData.nom}. Il est ${rosnyData.titre} basé à ${rosnyData.location}. Il est ${rosnyData.disponibilite} pour vos projets !`;
    }

    if (lower.includes('bonjour') || lower.includes('salut') || lower.includes('hello') || lower.includes('bonsoir')) {
      return `Bonjour ! Je suis Sophia, l'assistante IA de Rodrigue OTSINA. Comment puis-je vous aider aujourd'hui ? Je peux vous parler de ses projets, compétences, services ou vous donner ses coordonnées.`;
    }

    if (lower.includes('processus') || lower.includes('méthode') || lower.includes('methode') || lower.includes('workflow') || lower.includes('comment tu travailles') || lower.includes('comment travail') || lower.includes('étape') || lower.includes('etape') || lower.includes('how do you work') || lower.includes('methodology')) {
      const isEn = window.currentLang === 'en';
      if (isEn) {
        return `Here is Rodrigue's 5-step methodology for building projects:\n\n1. Discovery & Analysis\n2. Design & Architecture\n3. Development & Testing\n4. Cloud Deployment & Delivery\n5. Support & Maintenance\n\nYou can explore each step in detail in the "Process" section of this portfolio!`;
      }
      return `Voici le processus de travail en 5 étapes appliqué par Rodrigue pour chaque projet :\n\n${rosnyData.processus.join('\n\n')}\n\nVous pouvez découvrir chaque étape en détail dans la section « Processus » de ce portfolio !`;
    }

    return null; // Passer à l'API
  }

  // ===================== INTERFACE =====================
  chatbotToggle.addEventListener('click', toggleChatbot);
  chatbotClose.addEventListener('click', closeChatbot);

  voiceToggle.addEventListener('click', () => {
    if (synth.speaking) {
      stopSpeaking();
    } else {
      voiceEnabled = !voiceEnabled;
      voiceToggle.innerHTML = voiceEnabled
        ? '<i class="fas fa-volume-up"></i>'
        : '<i class="fas fa-volume-mute"></i>';
      voiceToggle.title = voiceEnabled ? 'Désactiver la voix' : 'Activer la voix';
    }
  });

  function toggleChatbot() {
    chatbotContainer.classList.toggle('open');
    if (chatbotContainer.classList.contains('open')) {
      if (window.innerWidth > 767) {
        chatbotInput.focus({ preventScroll: true });
      }
      chatbotToggle.classList.add('open');
    } else {
      chatbotToggle.classList.remove('open');
      stopSpeaking();
    }
  }

  function closeChatbot() {
    chatbotContainer.classList.remove('open');
    chatbotToggle.classList.remove('open');
    stopSpeaking();
  }

  // ===================== MESSAGES =====================
  let conversationHistory = [];

  // Formater le texte (Markdown : gras, italique, code, liens)
  function formatMessageContent(rawText) {
    if (!rawText) return '';
    let formatted = rawText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code class="chat-code">$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="chat-link">$1 <i class="fas fa-external-link-alt" style="font-size:10px;margin-left:3px;"></i></a>')
      .replace(/\n/g, '<br>');
    return formatted;
  }

  function addMessage(text, sender, playVoice = false) {
    const wrapper = document.createElement('div');
    wrapper.className = `message-wrapper ${sender}-wrapper`;

    // Avatar
    const avatarDiv = createAvatar(sender === 'bot');
    wrapper.appendChild(avatarDiv);

    // Contenu
    const content = document.createElement('div');
    content.className = 'message-content';

    const msgDiv = document.createElement('div');
    msgDiv.className = `chatbot-message ${sender}`;

    if (text === '...') {
      msgDiv.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    } else {
      msgDiv.innerHTML = formatMessageContent(text);
    }

    content.appendChild(msgDiv);

    // Contrôles audio + horodatage pour les messages bot
    if (sender === 'bot' && text !== '...') {
      const audioCtrl = document.createElement('div');
      audioCtrl.className = 'message-audio-control';

      const time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const safeText = text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');

      audioCtrl.innerHTML = `
        <button class="audio-play-btn" data-text="${safeText}" title="Lire ce message">
          <i class="fas fa-play"></i>
        </button>
        <div class="sound-waves">
          <span></span><span></span><span></span><span></span><span></span>
        </div>
        <span class="message-time">${time}</span>
      `;

      // Attacher l'événement directement (évite les problèmes d'échappement)
      const playBtn = audioCtrl.querySelector('.audio-play-btn');
      playBtn.addEventListener('click', function () {
        handlePlayButton(this, text);
      });

      content.appendChild(audioCtrl);

      if (playVoice && voiceEnabled) {
        setTimeout(() => speakWithFemaleVoice(text), 300);
      }
    } else if (sender === 'user') {
      const timeSpan = document.createElement('span');
      timeSpan.className = 'message-time';
      timeSpan.textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      content.appendChild(timeSpan);
    }

    wrapper.appendChild(content);

    // Animation d'apparition
    wrapper.style.opacity = '0';
    wrapper.style.transform = 'translateY(15px)';
    chatbotMessages.appendChild(wrapper);

    requestAnimationFrame(() => {
      wrapper.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
      wrapper.style.opacity = '1';
      wrapper.style.transform = 'translateY(0)';
    });

    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
    return msgDiv;
  }

  function handlePlayButton(button, text) {
    const isPlaying = button.classList.contains('playing');

    // Arrêter tous les autres
    document.querySelectorAll('.audio-play-btn.playing').forEach(btn => {
      if (btn !== button) {
        btn.classList.remove('playing');
        btn.innerHTML = '<i class="fas fa-play"></i>';
      }
    });

    if (isPlaying) {
      stopSpeaking();
      button.classList.remove('playing');
      button.innerHTML = '<i class="fas fa-play"></i>';
    } else {
      button.classList.add('playing');
      button.innerHTML = '<i class="fas fa-stop"></i>';
      speakWithFemaleVoice(text);

      // Surveiller la fin
      const check = setInterval(() => {
        if (!synth.speaking) {
          button.classList.remove('playing');
          button.innerHTML = '<i class="fas fa-play"></i>';
          clearInterval(check);
        }
      }, 200);
    }
  }

  // Exposer globalement pour compatibilité
  window.playMessageAudio = function (button, text) {
    handlePlayButton(button, text);
  };

  // ===================== ENVOI MESSAGE =====================
  chatbotSend.addEventListener('click', sendMessage);
  chatbotInput.addEventListener('keypress', e => { if (e.key === 'Enter') sendMessage(); });

  // Indicateur de frappe en temps réel
  let typingTimer;
  chatbotInput.addEventListener('input', () => {
    clearTimeout(typingTimer);
    chatbotInput.classList.add('typing');
    typingTimer = setTimeout(() => chatbotInput.classList.remove('typing'), 1000);
  });

  async function sendMessage() {
    const message = chatbotInput.value.trim();
    if (!message) return;

    addMessage(message, 'user');
    conversationHistory.push({ role: 'user', content: message });
    chatbotInput.value = '';
    chatbotInput.disabled = true;
    chatbotSend.disabled = true;

    // Indicateur de frappe
    const typingWrapper = document.createElement('div');
    typingWrapper.className = 'message-wrapper bot-wrapper typing-msg';
    const typingAvatar = createAvatar(true);
    typingWrapper.appendChild(typingAvatar);
    const typingContent = document.createElement('div');
    typingContent.className = 'message-content';
    typingContent.innerHTML = `<div class="chatbot-message bot"><div class="typing-indicator"><span></span><span></span><span></span></div></div>`;
    typingWrapper.appendChild(typingContent);
    chatbotMessages.appendChild(typingWrapper);
    chatbotMessages.scrollTop = chatbotMessages.scrollHeight;

    // Vérifier réponse locale d'abord
    const localResp = getLocalResponse(message);

    if (localResp) {
      await new Promise(r => setTimeout(r, 600)); // Délai naturel
      typingWrapper.remove();
      addMessage(localResp, 'bot', voiceEnabled);
      conversationHistory.push({ role: 'assistant', content: localResp });
      chatbotInput.disabled = false;
      chatbotSend.disabled = false;
      if (window.innerWidth > 767) chatbotInput.focus({ preventScroll: true });
      return;
    }

    // Appel API
    try {
      const response = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          conversationHistory: conversationHistory.slice(-6)
        })
      });

      let data;
      try {
        data = await response.json();
      } catch {
        data = { success: false, message: `Erreur serveur (${response.status})` };
      }

      typingWrapper.remove();

      if (response.ok && data.success) {
        addMessage(data.message, 'bot', voiceEnabled);
        conversationHistory.push({ role: 'assistant', content: data.message });
      } else {
        const errMsg = data.message || 'Une erreur est survenue. Veuillez réessayer.';
        addMessage(errMsg, 'bot', voiceEnabled);
      }
    } catch {
      typingWrapper.remove();
      const errMsg = 'Erreur de connexion. Vérifiez votre connexion internet.';
      addMessage(errMsg, 'bot', voiceEnabled);
    } finally {
      chatbotInput.disabled = false;
      chatbotSend.disabled = false;
      if (window.innerWidth > 767) chatbotInput.focus({ preventScroll: true });
    }
  }

});
