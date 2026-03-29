window.addEventListener('scroll', function() {
    const header = document.querySelector('header');
    if (window.scrollY > 50) {
        header.style.background = 'rgba(11, 9, 10, 0.95)';
        header.style.padding = '15px 0';
        header.style.boxShadow = '0 5px 20px rgba(0,0,0,0.5)';
    } else {
        header.style.background = 'var(--deep-black)';
        header.style.padding = '20px 0';
        header.style.boxShadow = 'none';
    }
});

// Configurações de Agenda
const HOURS = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"];
const MASTER_ADMIN = "Jhon";

function getBarberData() {
    const defaultData = { 
        "Jhon": { pass: "jhon123", phone: "5511999999999" }, 
        "Mike": { pass: "mike123", phone: "5511888888888" } 
    };
    const stored = localStorage.getItem('barber_team');
    return stored ? JSON.parse(stored) : defaultData;
}

function saveBarberData(data) {
    localStorage.setItem('barber_team', JSON.stringify(data));
    populateBarberSelects();
}

function getServicePrices() {
    const defaultPrices = {
        "Corte Clássico": { price: 45, category: "Cabelo" },
        "Barba de Respeito": { price: 35, category: "Barba" },
        "Combo Jhon": { price: 70, category: "Cabelo" }
    };
    const stored = localStorage.getItem('service_prices');
    return stored ? JSON.parse(stored) : defaultPrices;
}

function saveServicePrices(prices) {
    localStorage.setItem('service_prices', JSON.stringify(prices));
    populateServiceSelect();
    updateSiteServiceCards();
}

let authenticatedBarber = null;
let selectedSlot = null;

// Helper function to get today's date in YYYY-MM-DD format
function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Simulação de Banco de Dados (LocalStorage)
function getAvailability(barber, date) {
    const data = JSON.parse(localStorage.getItem(`agenda_${barber}_${date}`)) || [];
    return data; // Retorna array de horas liberadas
}

function getAppointments(barber, date) {
    return JSON.parse(localStorage.getItem(`booked_${barber}_${date}`)) || [];
}

function renderSlots(isClient = true) {
    const barber = document.getElementById('barber-select').value;
    const date = document.getElementById('date').value;
    const container = isClient ? document.getElementById('slots-container') : document.getElementById('admin-slots');
    
    container.innerHTML = ""; 
    selectedSlot = null; // Reseta o slot selecionado quando a data ou o barbeiro muda

    if (!isClient) {
        if (isGlobalView && authenticatedBarber === MASTER_ADMIN) {
            renderAllAppointments(date);
        } else {
            renderAppointments(barber, date);
        }
    }

    if (!date) {
        container.innerHTML = '<p class="info-text">Selecione uma data para ver horários</p>';
        return;
    }

    const todayStr = getTodayDate();
    if (isClient && date < todayStr) {
        container.innerHTML = '<p class="info-text">Data indisponível para agendamento.</p>';
        return;
    }

    const availableHours = getAvailability(barber, date);
    const bookedSlots = getAppointments(barber, date).map(app => app.slot);

    if (HOURS.length === 0) {
        container.innerHTML = '<p class="info-text">Nenhum horário configurado para este dia.</p>';
        return;
    }

    let hasAvailableSlots = false;
    HOURS.forEach(hour => {
        const div = document.createElement('div');
        div.innerText = hour;
        div.classList.add('slot');

        if (isClient) {
            const now = new Date();
            const [h, m] = hour.split(':').map(Number);
            const slotTime = new Date();
            slotTime.setHours(h, m, 0, 0);
            const isPastTime = (date === todayStr && slotTime < now);

            if (bookedSlots.includes(hour)) {
                div.classList.add('busy');
                div.setAttribute('data-tooltip', 'Horário já reservado');
            } else if (isPastTime) {
                div.classList.add('busy');
                div.setAttribute('data-tooltip', 'Este horário já passou');
            } else if (availableHours.includes(hour)) {
                div.classList.add('available');
                div.onclick = () => {
                    document.querySelectorAll('.slot').forEach(s => s.classList.remove('selected'));
                    div.classList.add('selected');
                    selectedSlot = hour;
                };
                hasAvailableSlots = true;
            } else {
                div.classList.add('busy');
                div.setAttribute('data-tooltip', 'Horário Indisponível');
            }
        } else {
            // Modo Admin
            if (availableHours.includes(hour)) div.classList.add('admin-on');
            else div.classList.add('admin-off'); // Adiciona a classe admin-off para horários não liberados
            
            div.onclick = () => {
                div.classList.toggle('admin-on');
                div.classList.toggle('admin-off');
            };
        }
        container.appendChild(div);
    });

    if (isClient && !hasAvailableSlots) {
        container.innerHTML = '<p class="info-text">Nenhum horário disponível para este barbeiro nesta data.</p>';
    }
}

// Gestão de Equipe (Logica Master)
function populateBarberSelects() {
    const barbers = Object.keys(getBarberData());
    const select = document.getElementById('barber-select');
    const current = select.value;
    select.innerHTML = barbers.map(b => `<option value="${b}">${b}${b === MASTER_ADMIN ? ' (Master)' : ''}</option>`).join('');
    if (barbers.includes(current)) select.value = current;
    else if (barbers.length > 0) select.value = barbers[0];
}

function populateServiceSelect() {
    const prices = getServicePrices();
    const select = document.getElementById('service');
    if (!select) return;

    // Agrupar serviços por categoria
    const categories = {};
    Object.keys(prices).forEach(name => {
        const cat = prices[name].category || "Geral";
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push({ name, ...prices[name] });
    });

    let html = '<option value="" disabled selected>Selecione um serviço</option>';
    for (const cat in categories) {
        html += `<optgroup label="${cat}">`;
        categories[cat].forEach(item => {
            html += `<option value="${item.name}">${item.name} - R$ ${item.price.toFixed(2).replace('.', ',')}</option>`;
        });
        html += `</optgroup>`;
    }
    select.innerHTML = html;
}

function renderServiceList() {
    const listDiv = document.getElementById('service-list-admin');
    const prices = getServicePrices();
    listDiv.innerHTML = Object.keys(prices).map(service => `
        <div class="barber-item-row">
            <span>
                <strong>${service}</strong>
                <span class="category-tag">${prices[service].category || 'Geral'}</span>
            </span>
            <div class="barber-actions" style="align-items: center;">
                <span style="font-size: 0.9rem; color: #666;">R$ </span>
                <input type="number" value="${prices[service].price || prices[service]}" 
                       onchange="updateServicePrice('${service}', this.value)" 
                       style="width: 70px; padding: 5px; margin: 0; font-size: 0.9rem; border: 1px solid #ddd; border-radius: 4px;">
                <button class="btn-del-barber" onclick="removeService('${service}')" style="margin-left: 10px;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function addNewService() {
    const name = document.getElementById('new-service-name').value.trim();
    const category = document.getElementById('new-service-category').value;
    const price = parseFloat(document.getElementById('new-service-price').value);

    if (!name || isNaN(price)) return alert("Preencha o nome e o preço corretamente.");

    const prices = getServicePrices();
    if (prices[name]) return alert("Este item já está cadastrado.");

    prices[name] = { price, category };
    saveServicePrices(prices);
    renderServiceList();

    document.getElementById('new-service-name').value = "";
    document.getElementById('new-service-price').value = "";
}

function removeService(serviceName) {
    if (confirm(`Deseja realmente remover o serviço "${serviceName}"?`)) {
        const prices = getServicePrices();
        delete prices[serviceName];
        saveServicePrices(prices);
        renderServiceList();
    }
}

function updateServicePrice(service, newValue) {
    const prices = getServicePrices();
    if (typeof prices[service] === 'object') prices[service].price = parseFloat(newValue) || 0;
    else prices[service] = { price: parseFloat(newValue) || 0, category: "Geral" };
    saveServicePrices(prices);
}

function updateSiteServiceCards() {
    const prices = getServicePrices();
    const cards = document.querySelectorAll('.service-card');
    cards.forEach(card => {
        const title = card.querySelector('h3').innerText;
        if (prices[title] !== undefined) {
            const priceSpan = card.querySelector('.price');
            const priceVal = typeof prices[title] === 'object' ? prices[title].price : prices[title];
            if (priceSpan) priceSpan.innerText = `R$ ${priceVal.toFixed(2).replace('.', ',')}`;
        }
    });
}

document.getElementById('btn-manage-services').onclick = () => {
    const panel = document.getElementById('service-management');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    renderServiceList();
};

function renderTeamList() {
    const listDiv = document.getElementById('barber-list-admin');
    const barbers = getBarberData();
    listDiv.innerHTML = Object.keys(barbers).map(name => `
        <div class="barber-item-row">
            <span><i class="fas fa-user-tag"></i> <strong>${name}</strong> ${name === MASTER_ADMIN ? '<span class="badge">Master</span>' : ''}</span>
            <span><small>${barbers[name].phone || 'S/ Tel'}</small></span>
            <div class="barber-actions">
                ${name !== MASTER_ADMIN ? `
                    <button class="btn-reset-pass" title="Editar Nome" onclick="editBarberName('${name}')" style="color: #2ecc71;"><i class="fas fa-user-edit"></i></button>
                    <button class="btn-reset-pass" title="Editar Telefone" onclick="editBarberPhone('${name}')" style="color: #3498db;"><i class="fas fa-edit"></i></button>
                    <button class="btn-reset-pass" title="Resetar Senha" onclick="resetBarberPassword('${name}')"><i class="fas fa-key"></i></button>
                    <button class="btn-del-barber" title="Remover" onclick="removeBarber('${name}')"><i class="fas fa-trash"></i></button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

function addNewBarber() {
    const name = document.getElementById('new-barber-name').value.trim();
    const phone = document.getElementById('new-barber-phone').value.trim();
    const pass = document.getElementById('new-barber-pass').value.trim();
    if (!name || !pass || !phone) return alert("Preencha nome, telefone e senha");
    
    const barbers = getBarberData();
    // Validação de nome (case-insensitive para evitar duplicatas confusas)
    if (Object.keys(barbers).some(b => b.toLowerCase() === name.toLowerCase())) return alert("Este barbeiro já está cadastrado.");
    
    barbers[name] = { pass, phone };
    saveBarberData(barbers);
    renderTeamList();
    document.getElementById('new-barber-name').value = "";
    document.getElementById('new-barber-phone').value = "";
    document.getElementById('new-barber-pass').value = "";
}

function removeBarber(name) {
    if (name === MASTER_ADMIN) return;
    if (confirm(`Remover ${name} da equipe?`)) {
        const barbers = getBarberData();
        delete barbers[name];
        saveBarberData(barbers);
        if (document.getElementById('team-management').style.display !== 'none') renderTeamList();
    }
}

function editBarberName(oldName) {
    if (oldName === MASTER_ADMIN) return alert("O nome do Administrador Master não pode ser alterado.");
    
    const barbers = getBarberData();
    const newName = prompt(`Digite o novo nome para ${oldName}:`, oldName);

    if (newName && newName.trim() !== "" && newName.trim() !== oldName) {
        const trimmedName = newName.trim();
        if (barbers[trimmedName]) return alert("Já existe um profissional cadastrado com este nome.");

        // Transfere os dados para a nova chave e remove a antiga
        barbers[trimmedName] = barbers[oldName];
        delete barbers[oldName];
        
        saveBarberData(barbers);
        renderTeamList();
    }
}

function editBarberPhone(name) {
    const barbers = getBarberData();
    const currentPhone = barbers[name].phone || "";
    const newPhone = prompt(`Digite o novo WhatsApp para ${name} (apenas números):`, currentPhone);
    
    if (newPhone !== null && newPhone.trim() !== "") {
        barbers[name].phone = newPhone.trim();
        saveBarberData(barbers);
        renderTeamList();
    }
}

function resetBarberPassword(name) {
    if (name === MASTER_ADMIN) return;
    const newPass = prompt(`Digite a nova senha para o barbeiro ${name}:`);
    if (newPass && newPass.trim() !== "") {
        const barbers = getBarberData();
        if (typeof barbers[name] === 'object') {
            barbers[name].pass = newPass.trim();
        } else {
            barbers[name] = newPass.trim();
        }
        saveBarberData(barbers);
        alert(`Senha de ${name} atualizada com sucesso!`);
    }
}

function changeOwnPassword() {
    if (!authenticatedBarber) return;
    const newPass = prompt(`Digite sua nova senha, ${authenticatedBarber}:`);
    if (newPass && newPass.trim() !== "") {
        const barbers = getBarberData();
        if (typeof barbers[authenticatedBarber] === 'object') {
            barbers[authenticatedBarber].pass = newPass.trim();
        } else {
            barbers[authenticatedBarber] = newPass.trim();
        }
        saveBarberData(barbers);
        alert("Sua senha foi alterada com sucesso!");
    }
}

document.getElementById('btn-manage-team').onclick = () => {
    const panel = document.getElementById('team-management');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    renderTeamList();
};

document.getElementById('btn-change-pass').onclick = changeOwnPassword;

// Inicializa o input de data e renderiza os slots na carga da página
function initializeBookingForm() {
    populateBarberSelects(); // Preenche a lista de barbeiros no select
    populateServiceSelect(); // Preenche a lista de serviços no select
    setupMobileMenu(); // Inicializa o menu hambúrguer
    
    const dateInput = document.getElementById('date');
    const today = getTodayDate();
    dateInput.min = today; // Restringe datas passadas
    dateInput.value = today; // Define a data padrão como hoje

    setupLoginEventListeners(); // Configura os eventos de teclado uma única vez

    document.getElementById('filter-category-admin')?.addEventListener('change', () => {
        renderSlots(false);
    });

    renderSlots(true);  // Renderiza os slots do cliente inicialmente
    renderSlots(false); // Carrega automaticamente os horários no painel admin
    updateSiteServiceCards(); // Atualiza os preços na landing page
}

function setupMobileMenu() {
    const menuToggle = document.getElementById('mobile-menu');
    const navLinks = document.querySelector('.nav-links');
    const header = document.querySelector('header');

    if (menuToggle && navLinks) {
        menuToggle.onclick = () => {
            navLinks.classList.toggle('active');
            header.classList.toggle('menu-open');
            const icon = menuToggle.querySelector('i');
            icon.classList.toggle('fa-bars');
            icon.classList.toggle('fa-times');
        };

        // Fecha o menu ao clicar em qualquer link
        navLinks.querySelectorAll('a').forEach(link => {
            link.onclick = () => {
                navLinks.classList.remove('active');
                header.classList.remove('menu-open');
                const icon = menuToggle.querySelector('i');
                icon.classList.add('fa-bars');
                icon.classList.remove('fa-times');
            };
        });
    }
}

function renderAppointments(barber, date, isMultiple = false) {
    const container = document.getElementById('appointments-container');
    const financialContainer = document.getElementById('financial-summary');
    const categoryFilter = document.getElementById('filter-category-admin')?.value || "Todas";
    const prices = getServicePrices();
    if (!container || !financialContainer) return;

    let appointments = [];

    if (isMultiple && Array.isArray(barber)) {
        // Se for visão global, busca agendamentos de todos os barbeiros da lista
        barber.forEach(b => {
            const apps = getAppointments(b, date).map(a => ({ ...a, barberName: b }));
            appointments = [...appointments, ...apps];
        });
    } else {
        appointments = getAppointments(barber, date);
    }

    // Aplica o filtro de categoria
    if (categoryFilter !== "Todas") {
        appointments = appointments.filter(app => {
            const serviceData = prices[app.service];
            const cat = typeof serviceData === 'object' ? serviceData.category : "Geral";
            return cat === categoryFilter;
        });
    }

    if (appointments.length === 0) {
        container.innerHTML = '<p class="info-text">Nenhum agendamento para esta data.</p>';
        financialContainer.style.display = 'none';
        return;
    }

    const totalRevenue = appointments.reduce((total, app) => {
        const serviceData = prices[app.service];
        const price = typeof serviceData === 'object' ? serviceData.price : (serviceData || 0);
        return total + price;
    }, 0);
    financialContainer.style.display = 'flex';
    financialContainer.innerHTML = `
        <h4>Previsão de Faturamento</h4>
        <div class="financial-total">R$ ${totalRevenue.toFixed(2).replace('.', ',')}</div>
    `;

    appointments.sort((a, b) => a.slot.localeCompare(b.slot));
    container.innerHTML = appointments.map((app, index) => {
        const serviceData = prices[app.service];
        const category = (typeof serviceData === 'object' ? serviceData.category : "Geral").toLowerCase();
        
        return `
        <div class="appointment-card cat-${category}">
            <div class="app-time">${app.slot}</div>
            <div class="app-info">
                <strong>${app.name}</strong>
                <span>
                    <i class="fas fa-cut"></i> ${app.service} 
                    ${isMultiple ? ` - <b>Barbeiro: ${app.barberName}</b>` : ''}
                </span>
            </div>
            <button class="btn-delete-app" onclick="deleteAppointment('${isMultiple ? app.barberName : barber}', '${date}', '${app.slot}')">
                <i class="fas fa-trash"></i>
            </button>
        </div>
        `;
    }).join('');
}

function deleteAppointment(barber, date, slot) {
    let appointments = getAppointments(barber, date);
    const filteredAppointments = appointments.filter(app => app.slot !== slot);
    localStorage.setItem(`booked_${barber}_${date}`, JSON.stringify(filteredAppointments));
    renderSlots(false);
}

document.addEventListener('DOMContentLoaded', initializeBookingForm);

// Alternar entre Cliente e Barbeiro
function openAdminPanel() {
    const selectedBarber = document.getElementById('barber-select').value;
    
    if (authenticatedBarber !== selectedBarber) {
        const passwordInput = document.getElementById('admin-password');
        if (passwordInput) passwordInput.value = "";
        document.getElementById('login-title').innerText = `Acesso: ${selectedBarber}`;
        document.getElementById('login-modal').style.display = 'flex';
        setTimeout(() => passwordInput?.focus(), 50);
        return;
    }

    document.querySelector('.booking-controls').classList.add('admin-active');
    document.getElementById('admin-panel').style.display = 'block';
    document.getElementById('appointment-form').style.display = 'none';
    document.getElementById('view-admin').classList.add('active');
    document.getElementById('view-client').classList.remove('active');
    document.getElementById('admin-welcome').innerText = `Gestão de Agenda: ${authenticatedBarber}`;

    document.getElementById('btn-change-pass').style.display = 'block';
    document.getElementById('btn-manage-team').style.display = (authenticatedBarber === MASTER_ADMIN) ? 'block' : 'none';
    document.getElementById('btn-manage-services').style.display = (authenticatedBarber === MASTER_ADMIN) ? 'block' : 'none';
    document.getElementById('filter-all-container').style.display = (authenticatedBarber === MASTER_ADMIN) ? 'block' : 'none';

    // Bloqueia o seletor para que o barbeiro gerencie apenas sua própria agenda
    document.getElementById('barber-select').disabled = true;

    // Garante que o input de data esteja configurado para a visualização do admin
    const dateInput = document.getElementById('date');
    dateInput.min = getTodayDate(); // Garante que o admin também não possa selecionar datas passadas
    if (!dateInput.value) {
        dateInput.value = getTodayDate();
    }
    renderSlots(false);
}

let isGlobalView = false;
function toggleGlobalView() {
    isGlobalView = !isGlobalView;
    const btn = document.getElementById('btn-global-view');
    const date = document.getElementById('date').value;
    
    if (isGlobalView) {
        btn.innerHTML = '<i class="fas fa-user"></i> Voltar para minha agenda';
        btn.style.background = 'var(--primary-red)';
        renderAllAppointments(date);
    } else {
        btn.innerHTML = '<i class="fas fa-eye"></i> Ver Todos os Agendamentos';
        btn.style.background = 'var(--matte-black)';
        renderAppointments(authenticatedBarber, date);
    }
}

function renderAllAppointments(date) {
    const barbers = Object.keys(getBarberData());
    renderAppointments(barbers, date, true);
}

function setupLoginEventListeners() {
    const passwordInput = document.getElementById('admin-password');
    passwordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            validateLogin();
        }
    });
}

function closeLoginModal() {
    document.getElementById('login-modal').style.display = 'none';
    document.getElementById('admin-password').value = "";
}

function validateLogin() {
    const barbers = getBarberData();
    const barberSelect = document.getElementById('barber-select');
    const passwordInput = document.getElementById('admin-password');
    
    const selectedBarber = barberSelect.value;
    const enteredPass = passwordInput.value.trim();
    
    const storedBarber = barbers[selectedBarber];
    const correctPass = storedBarber?.pass || storedBarber;

    if (enteredPass && enteredPass === correctPass) {
        authenticatedBarber = selectedBarber;
        closeLoginModal();
        openAdminPanel();
    } else {
        alert(`Senha incorreta para o profissional: ${selectedBarber}`);
        passwordInput.value = "";
        passwordInput.focus();
    }
}

function logoutAdmin() {
    authenticatedBarber = null;
    document.getElementById('barber-select').disabled = false;
    switchToClientView();
}

function switchToClientView() {
    document.querySelector('.booking-controls').classList.remove('admin-active');
    document.getElementById('admin-panel').style.display = 'none';
    document.getElementById('appointment-form').style.display = 'block';
    document.getElementById('view-client').classList.add('active');
    document.getElementById('view-admin').classList.remove('active');
    document.getElementById('barber-select').disabled = false;
    renderSlots(true);
}

document.getElementById('view-admin').onclick = openAdminPanel;
document.getElementById('view-client').onclick = switchToClientView;


// Salvar agenda (Profissional)
document.getElementById('save-availability').onclick = () => {
    const barber = document.getElementById('barber-select').value;
    const date = document.getElementById('date').value;
    
    if (!date) {
        alert("Por favor, selecione uma data para salvar a disponibilidade.");
        return;
    }

    const slots = Array.from(document.querySelectorAll('#admin-slots .admin-on')).map(el => el.innerText);
    localStorage.setItem(`agenda_${barber}_${date}`, JSON.stringify(slots));
    alert(`Agenda de ${barber} atualizada para o dia ${date}!`);
    renderSlots(false); // Re-renderiza os slots do admin para mostrar o estado salvo
};

// Atualiza os slots quando a data ou o barbeiro muda
document.getElementById('date').addEventListener('change', () => {
    renderSlots(true);
    renderSlots(false);
});
document.getElementById('barber-select').addEventListener('change', () => {
    renderSlots(true);
    renderSlots(false);
});

// Envio Final
document.getElementById('appointment-form').onsubmit = function(e) {
    e.preventDefault();
    if (!selectedSlot) return alert("Por favor, selecione um horário disponível.");

    const nameInput = document.getElementById('name');
    const serviceInput = document.getElementById('service');
    const dateInput = document.getElementById('date');
    const barberSelect = document.getElementById('barber-select');

    // Validação dos campos
    if (!nameInput.value.trim()) {
        alert("Por favor, preencha seu nome.");
        nameInput.focus();
        return;
    }
    if (!serviceInput.value) {
        alert("Por favor, selecione um serviço.");
        serviceInput.focus();
        return;
    }
    if (!barberSelect.value) {
        alert("Por favor, selecione um barbeiro.");
        barberSelect.focus();
        return;
    }
    if (!dateInput.value) {
        alert("Por favor, selecione uma data.");
        dateInput.focus();
        return;
    }
    if (!selectedSlot) {
        alert("Por favor, selecione um horário disponível.");
        return;
    }

    const data = {
        name: nameInput.value.trim(),
        barber: barberSelect.value,
        service: serviceInput.value,
        date: dateInput.value,
        slot: selectedSlot,
        notes: document.getElementById('notes').value
    };

    const today = getTodayDate();
    if (data.date < today) {
        alert("Erro: Não é possível realizar agendamentos em datas passadas.");
        return;
    }

    // Salvar no LocalStorage para o Barbeiro ver
    const appointmentKey = `booked_${data.barber}_${data.date}`;
    const existingAppointments = getAppointments(data.barber, data.date);
    existingAppointments.push(data);
    localStorage.setItem(appointmentKey, JSON.stringify(existingAppointments));

    // Exibe o modal de sucesso estilizado
    showSuccessModal(data);
    
    // Limpa o formulário e atualiza a interface
    document.getElementById('appointment-form').reset();
    selectedSlot = null;
    renderSlots(true);
    renderSlots(false);
};

function showSuccessModal(data) {
    const modal = document.getElementById('success-modal');
    const details = document.getElementById('success-details');
    details.innerHTML = `<strong>Profissional:</strong> ${data.barber}<br>
                         <strong>Data:</strong> ${data.date.split('-').reverse().join('/')}<br>
                         <strong>Horário:</strong> ${data.slot}`;
    modal.style.display = 'flex';
}

function closeSuccessModal() {
    document.getElementById('success-modal').style.display = 'none';
}