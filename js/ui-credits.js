/**
 * Modale partagée « Crédits & Licences » pour l'Observatoire 3D et la Carte Sectorielle.
 */

export function setupCreditsModal({ buttonEl, modalEl, closeEl, pluginManager, config }) {
  if (!buttonEl || !modalEl) return;

  function renderContent() {
    const body = modalEl.querySelector('[data-credits-body]');
    if (!body) return;

    const loadedPlugins = pluginManager?.loaded || [];
    const rejectedPlugins = pluginManager?.rejected || [];
    const storagePrefix = config?.app?.storagePrefix || 'observatory_';

    body.innerHTML = '';

    const sections = [
      {
        title: 'Licences & Code',
        items: [
          'Code du squelette, interfaces et textures procédurales Canvas : Licence MIT.',
          'Moteur 3D embarqué en local : Three.js v0.169.0 (Licence MIT, aucun appel CDN).',
          'Conception & assemblage : Construit avec l’aide d’IA.'
        ]
      },
      {
        title: 'Transparence sur le périmètre public',
        items: [
          'Ce squelette communautaire ne contient que le cœur homelab 100 % dynamique, piloté par JSON.',
          'Les éléments tiers (fan art, modèles spatiaux soumis à licences restrictives) et les équipements personnels ont été volontairement retirés pour préserver une licence MIT pure et la vie privée.',
          'Vous pouvez brancher vos propres textures locales (appearance.texture), modèles .glb (appearance.model) ou extensions locales dans plugins/ pour un usage privé en respectant leurs licences.'
        ]
      },
      {
        title: 'Stockage navigateur & Confidentialité',
        items: [
          `Zéro télémétrie, zéro requête distante : seules vos préférences d’affichage locales peuvent être mémorisées sous le préfixe « ${storagePrefix} ».`
        ]
      }
    ];

    sections.forEach((sec) => {
      const h3 = document.createElement('h3');
      h3.textContent = sec.title;
      body.appendChild(h3);

      const ul = document.createElement('ul');
      sec.items.forEach((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      });
      body.appendChild(ul);
    });

    const plugTitle = document.createElement('h3');
    plugTitle.textContent = `Plugins locaux (${loadedPlugins.length} actif(s))`;
    body.appendChild(plugTitle);

    const plugList = document.createElement('ul');
    if (loadedPlugins.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'Aucun plugin actif dans config.json.';
      plugList.appendChild(li);
    } else {
      loadedPlugins.forEach((entry) => {
        const li = document.createElement('li');
        li.textContent = `${entry.name} (v${entry.version}) — ${entry.description || entry.path}`;
        plugList.appendChild(li);
      });
    }
    rejectedPlugins.forEach((rej) => {
      const li = document.createElement('li');
      li.className = 'text-warn';
      li.textContent = `Refusé : ${rej.path} (${rej.reason})`;
      plugList.appendChild(li);
    });
    body.appendChild(plugList);
  }

  function openModal() {
    renderContent();
    modalEl.classList.remove('hidden');
  }

  function closeModal() {
    modalEl.classList.add('hidden');
  }

  buttonEl.addEventListener('click', openModal);
  if (closeEl) closeEl.addEventListener('click', closeModal);
  modalEl.addEventListener('click', (ev) => {
    if (ev.target === modalEl) closeModal();
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !modalEl.classList.contains('hidden')) {
      closeModal();
    }
  });
}
