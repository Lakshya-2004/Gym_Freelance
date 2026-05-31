const api = {
  async get(path) {
    const response = await fetch(path);

    if (!response.ok) {
      throw new Error('Could not load data');
    }

    return response.json();
  },

  async post(path, data) {
    const response = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Something went wrong');
    }

    return result;
  }
};

const formatCurrency = amount =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);

const qs = selector => document.querySelector(selector);

const qsa = selector => [
  ...document.querySelectorAll(selector)
];

function setLoading(container, message = 'Loading...') {

  if (!container) return;

  container.innerHTML = `
    <div class="feature-card">
      <p>${message}</p>
    </div>
  `;
}

async function loadClasses() {

  const grid = qs('#classesGrid');

  if (!grid) return;

  setLoading(grid, 'Loading classes...');

  try {

    const { classes } = await api.get('/api/classes');

    grid.innerHTML = classes.map(item => `
      <article class="class-card reveal visible">

        <div>
          <div class="class-icon">
            ${item.icon}
          </div>

          <h3>${item.name}</h3>

          <p>${item.time}</p>
        </div>

        <div class="class-meta">
          <span class="pill">${item.duration}</span>
          <span class="pill">${item.level}</span>
        </div>

      </article>
    `).join('');

  } catch (error) {

    grid.innerHTML = `
      <div class="feature-card">
        <p>Unable to load classes right now.</p>
      </div>
    `;
  }
}

async function loadPlans() {

  const grid = qs('#plansGrid');

  if (!grid) return;

  setLoading(grid, 'Loading plans...');

  try {

    const { plans } = await api.get('/api/plans');

    grid.innerHTML = plans.map(plan => `
      <article class="pricing-card ${plan.popular ? 'popular' : ''} reveal visible">

        ${plan.popular
          ? '<span class="popular-badge">Most Popular</span>'
          : ''
        }

        <h3>${plan.name}</h3>

        <p>${plan.description}</p>

        <div class="price">
          <strong>${formatCurrency(plan.price)}</strong>
          <span>/${plan.period}</span>
        </div>

        <ul class="feature-list">
          ${plan.features.map(feature => `
            <li>${feature}</li>
          `).join('')}
        </ul>

        <button
          class="btn choose-plan"
          data-plan-id="${plan.id}"
          data-plan-name="${plan.name}"
        >
          Choose ${plan.name}
        </button>

      </article>
    `).join('');

  } catch (error) {

    grid.innerHTML = `
      <div class="feature-card">
        <p>Unable to load membership plans right now.</p>
      </div>
    `;
  }
}

async function loadTrainers() {

  const grid = qs('#trainersGrid');

  if (!grid) return;

  setLoading(grid, 'Loading trainers...');

  try {

    const { trainers } = await api.get('/api/trainers');

    grid.innerHTML = trainers.map(trainer => `
      <article class="trainer-card reveal visible">

        <div class="avatar">
          ${trainer.avatar}
        </div>

        <h3>${trainer.name}</h3>

        <p>
          <strong>${trainer.role}</strong>
          · ${trainer.experience}
        </p>

        <p>${trainer.specialty}</p>

      </article>
    `).join('');

  } catch (error) {

    grid.innerHTML = `
      <div class="feature-card">
        <p>Unable to load trainers right now.</p>
      </div>
    `;
  }
}

function setupNav() {

  const toggle = qs('.nav-toggle');
  const links = qs('.nav-links');

  if (!toggle || !links) return;

  toggle.addEventListener('click', () => {

    const isOpen = document.body.classList.toggle('nav-open');

    toggle.setAttribute(
      'aria-expanded',
      String(isOpen)
    );
  });

  links.addEventListener('click', event => {

    if (event.target.matches('a')) {

      document.body.classList.remove('nav-open');

      toggle.setAttribute(
        'aria-expanded',
        'false'
      );
    }
  });
}

function setupReveal() {

  const elements = qsa('.reveal');

  if (!elements.length) return;

  if (!('IntersectionObserver' in window)) {

    elements.forEach(el => {
      el.classList.add('visible');
    });

    return;
  }

  const observer = new IntersectionObserver(entries => {

    entries.forEach(entry => {

      if (entry.isIntersecting) {

        entry.target.classList.add('visible');

        observer.unobserve(entry.target);
      }
    });

  }, {
    threshold: 0.16
  });

  elements.forEach(el => {
    observer.observe(el);
  });
}

function setupBmi() {

  const form = qs('#bmiForm');
  const output = qs('#bmiResult');

  if (!form || !output) return;

  form.addEventListener('submit', event => {

    event.preventDefault();

    const height =
      Number(qs('#height').value) / 100;

    const weight =
      Number(qs('#weight').value);

    if (!height || !weight) {
      output.textContent =
        'Please enter valid height and weight.';
      return;
    }

    const bmi =
      weight / (height * height);

    let category = 'Healthy';

    if (bmi < 18.5) {
      category = 'Underweight';
    } else if (bmi >= 25 && bmi < 30) {
      category = 'Overweight';
    } else if (bmi >= 30) {
      category = 'Obesity';
    }

    output.textContent =
      `Your BMI is ${bmi.toFixed(1)} (${category})`;
  });
}

function formDataToObject(form) {

  return Object.fromEntries(
    new FormData(form).entries()
  );
}

function setStatus(element, message, type = '') {

  if (!element) return;

  element.textContent = message;

  element.className =
    `form-status ${type}`.trim();
}

function setupLeadForm() {

  const form = qs('#leadForm');
  const status = qs('#leadStatus');

  if (!form || !status) return;

  form.addEventListener('submit', async event => {

    event.preventDefault();

    const button =
      form.querySelector('button[type="submit"]');

    button.disabled = true;

    setStatus(
      status,
      'Sending your request...'
    );

    try {

      const result = await api.post(
        '/api/leads',
        formDataToObject(form)
      );

      setStatus(
        status,
        result.message,
        'success'
      );

      form.reset();

    } catch (error) {

      setStatus(
        status,
        error.message,
        'error'
      );

    } finally {

      button.disabled = false;
    }
  });
}

function setupMembershipModal() {

  const modal = qs('#membershipModal');
  const form = qs('#membershipForm');
  const status = qs('#membershipStatus');
  const planInput = qs('#selectedPlanId');
  const planText = qs('#modalPlanText');

  if (
    !modal ||
    !form ||
    !status ||
    !planInput ||
    !planText
  ) return;

  document.addEventListener('click', event => {

    const chooseButton =
      event.target.closest('.choose-plan');

    if (chooseButton) {

      planInput.value =
        chooseButton.dataset.planId;

      planText.textContent =
        `You selected the ${chooseButton.dataset.planName} plan. Complete the form and our team will contact you.`;

      setStatus(status, '');

      modal.classList.add('open');

      modal.setAttribute(
        'aria-hidden',
        'false'
      );

      const nameInput =
        form.querySelector('input[name="name"]');

      if (nameInput) {
        nameInput.focus();
      }
    }

    if (
      event.target.matches('[data-close-modal]')
    ) {

      modal.classList.remove('open');

      modal.setAttribute(
        'aria-hidden',
        'true'
      );
    }
  });

  document.addEventListener('keydown', event => {

    if (event.key === 'Escape') {

      modal.classList.remove('open');

      modal.setAttribute(
        'aria-hidden',
        'true'
      );
    }
  });

  form.addEventListener('submit', async event => {

    event.preventDefault();

    const button =
      form.querySelector('button[type="submit"]');

    button.disabled = true;

    setStatus(
      status,
      'Submitting membership request...'
    );

    try {

      const result = await api.post(
        '/api/memberships',
        formDataToObject(form)
      );

      setStatus(
        status,
        result.message,
        'success'
      );

      form.reset();

      setTimeout(() => {

        modal.classList.remove('open');

        modal.setAttribute(
          'aria-hidden',
          'true'
        );

      }, 1500);

    } catch (error) {

      setStatus(
        status,
        error.message,
        'error'
      );

    } finally {

      button.disabled = false;
    }
  });
}

async function init() {

  const year = qs('#year');

  if (year) {
    year.textContent =
      new Date().getFullYear();
  }

  setupNav();

  setupReveal();

  setupBmi();

  setupLeadForm();

  setupMembershipModal();

  await Promise.all([
    loadClasses(),
    loadPlans(),
    loadTrainers()
  ]);
}

document.addEventListener(
  'DOMContentLoaded',
  init
);