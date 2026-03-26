const QUARTERS = ["Q1 2026", "Q2 2026", "Q3 2026", "Q4 2026", "Q1 2027", "Q2 2027", "Q3 2027", "Q4 2027", "Q1 2028", "Q2 2028", "Q3 2028"];

let appData = [];

document.addEventListener('DOMContentLoaded', () => {
    loadData();
    setupEventListeners();
    renderAll();
});

function loadData() {
    const stored = localStorage.getItem('mediTechData');
    if (stored) {
        appData = JSON.parse(stored);
    } else {
        resetData(false);
    }
}

function saveData() {
    localStorage.setItem('mediTechData', JSON.stringify(appData));
    renderAll();
}

function resetData(render = true) {
    appData = JSON.parse(JSON.stringify(defaultData));
    if (render) saveData();
}

function setupEventListeners() {
    // Nav menu
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            
            e.currentTarget.classList.add('active');
            const target = e.currentTarget.getAttribute('data-target');
            document.getElementById(`view-${target}`).classList.add('active');
        });
    });

    // Modals
    document.getElementById('add-activity-btn').addEventListener('click', () => openModal());
    document.getElementById('close-modal').addEventListener('click', closeModal);
    document.getElementById('cancel-btn').addEventListener('click', (e) => { e.preventDefault(); closeModal(); });
    
    // Form Submit
    document.getElementById('save-btn').addEventListener('click', saveActivity);

    // Search & Filter
    document.getElementById('search-input').addEventListener('input', renderActivities);
    document.getElementById('filter-phase').addEventListener('change', renderActivities);
    document.getElementById('filter-status').addEventListener('change', renderActivities);

    // Data Management
    document.getElementById('export-data').addEventListener('click', exportData);
    document.getElementById('import-data').addEventListener('click', () => document.getElementById('file-upload').click());
    document.getElementById('file-upload').addEventListener('change', importData);
    document.getElementById('reset-data').addEventListener('click', () => {
        if(confirm("Are you sure you want to reset to original data? All custom entries will be lost.")) {
            resetData();
            showToast("Data reset successfully.");
        }
    });
}

function renderAll() {
    updateFilters();
    renderOverview();
    renderGantt();
    renderActivities();
}

function updateFilters() {
    const phaseSelect = document.getElementById('filter-phase');
    const phases = [...new Set(appData.map(d => d.phase))].sort();
    
    // keep current selection
    const currPhase = phaseSelect.value;
    phaseSelect.innerHTML = '<option value="All">All Phases</option>';
    phases.forEach(p => {
        const option = document.createElement('option');
        option.value = p; option.textContent = p;
        phaseSelect.appendChild(option);
    });
    if (Object.values(phaseSelect.options).some(o => o.value === currPhase)) {
        phaseSelect.value = currPhase;
    }
}

function renderOverview() {
    document.getElementById('stat-total').textContent = appData.length;
    const completed = appData.filter(d => ['Validated', 'Closed'].includes(d.status)).length;
    document.getElementById('stat-completed').textContent = completed;
    
    const progress = appData.length > 0 ? Math.round((completed / appData.length) * 100) : 0;
    document.getElementById('stat-progress').textContent = `${progress}%`;
    document.getElementById('stat-progress-bar').style.width = `${progress}%`;

    // Phase Progress
    const phaseList = document.getElementById('phase-progress-list');
    phaseList.innerHTML = '';
    const phases = [...new Set(appData.map(d => d.phase))];
    phases.forEach(p => {
        const tasks = appData.filter(d => d.phase === p);
        const done = tasks.filter(d => ['Validated', 'Closed'].includes(d.status)).length;
        const pct = Math.round((done / tasks.length) * 100) || 0;
        
        phaseList.innerHTML += `
            <div class="phase-item">
                <div class="phase-header"><span>${p}</span><span>${done}/${tasks.length} (${pct}%)</span></div>
                <div class="progress-bar-container"><div class="progress-bar-fill" style="width: ${pct}%"></div></div>
            </div>
        `;
    });

    // Status Chart (simple HTML based)
    const statusChart = document.getElementById('status-distribution');
    const statuses = {};
    appData.forEach(d => { statuses[d.status] = (statuses[d.status] || 0) + 1; });
    statusChart.innerHTML = '';
    Object.entries(statuses).sort((a,b) => b[1]-a[1]).forEach(([status, count]) => {
        statusChart.innerHTML += `
            <div class="phase-item">
                <div class="phase-header">
                    <span><span class="status-badge" style="background:${getStatusColor(status)}; padding: 0.15rem 0.5rem">${status}</span></span>
                    <span>${count}</span>
                </div>
                <div class="progress-bar-container"><div class="progress-bar-fill" style="background: ${getStatusColor(status)}; width: ${(count/appData.length)*100}%"></div></div>
            </div>
        `;
    });
}

function renderGantt() {
    const qHeader = document.getElementById('gantt-quarters');
    qHeader.innerHTML = '';
    QUARTERS.forEach(q => {
        qHeader.innerHTML += `<div class="gantt-quarter">${q}</div>`;
    });

    const body = document.getElementById('gantt-body');
    body.innerHTML = '';
    
    // Sort logic: grouping by phase
    const sorted = [...appData].sort((a,b) => a.phase.localeCompare(b.phase) || a.id - b.id);
    
    sorted.forEach(task => {
        const startIndex = QUARTERS.indexOf(task.start);
        const endIndex = QUARTERS.indexOf(task.end);
        
        const valid = startIndex >= 0 && startIndex < QUARTERS.length;
        
        let barHtml = '';
        if (valid) {
            const endIdxCalc = (endIndex >= 0 && endIndex >= startIndex) ? endIndex : startIndex;
            const length = endIdxCalc - startIndex + 1;
            const leftPct = (startIndex / QUARTERS.length) * 100;
            const widthPct = (length / QUARTERS.length) * 100;
            const color = getStatusColor(task.status);
            barHtml = `<div class="gantt-bar" style="left: ${leftPct}%; width: ${widthPct}%; background: ${color};" title="${task.activity} | ${task.start} - ${task.end}"></div>`;
        }

        body.innerHTML += `
            <div class="gantt-row" onclick="editActivity(${task.id})">
                <div class="gantt-task-name">
                    ${task.activity}
                    <small>${task.phase}</small>
                </div>
                <div class="gantt-timeline-area">
                    ${barHtml}
                </div>
            </div>
        `;
    });
}

function renderActivities() {
    const search = document.getElementById('search-input').value.toLowerCase();
    const phaseF = document.getElementById('filter-phase').value;
    const statusF = document.getElementById('filter-status').value;

    const tbody = document.getElementById('activities-tbody');
    tbody.innerHTML = '';

    const filtered = appData.filter(d => {
        const matchSearch = d.activity.toLowerCase().includes(search) || d.responsible.toLowerCase().includes(search);
        const matchPhase = phaseF === 'All' || d.phase === phaseF;
        const matchStatus = statusF === 'All' || d.status === statusF;
        return matchSearch && matchPhase && matchStatus;
    });

    filtered.forEach(task => {
        tbody.innerHTML += `
            <tr>
                <td><small>${task.phase}</small></td>
                <td><strong>${task.activity}</strong></td>
                <td>${task.responsible}</td>
                <td>${task.start} - ${task.end}</td>
                <td><span class="status-badge" style="background: ${getStatusColor(task.status)}">${task.status}</span></td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn edit" onclick="editActivity(${task.id})">✎</button>
                        <button class="action-btn delete" onclick="deleteActivity(${task.id})">✖</button>
                    </div>
                </td>
            </tr>
        `;
    });
}

function openModal(taskId = null) {
    document.getElementById('edit-modal').classList.remove('hidden');
    const form = document.getElementById('activity-form');
    form.reset();

    if (taskId) {
        document.getElementById('modal-title').textContent = "Edit Activity";
        const task = appData.find(d => d.id === taskId);
        document.getElementById('form-id').value = task.id;
        document.getElementById('form-phase').value = task.phase;
        document.getElementById('form-activity').value = task.activity;
        document.getElementById('form-responsible').value = task.responsible;
        document.getElementById('form-start').value = task.start;
        document.getElementById('form-end').value = task.end;
        document.getElementById('form-duration').value = task.duration;
        
        let statusField = document.getElementById('form-status');
        if (!Array.from(statusField.options).map(o => o.value).includes(task.status)) {
            let opt = document.createElement('option');
            opt.value = task.status; opt.text = task.status;
            statusField.appendChild(opt);
        }
        statusField.value = task.status;
        document.getElementById('form-remarks').value = task.remarks;
    } else {
        document.getElementById('modal-title').textContent = "New Activity";
        document.getElementById('form-id').value = "";
    }
}

function closeModal() {
    document.getElementById('edit-modal').classList.add('hidden');
}

function saveActivity(e) {
    e.preventDefault();
    const id = document.getElementById('form-id').value;
    const taskObj = {
        phase: document.getElementById('form-phase').value,
        activity: document.getElementById('form-activity').value,
        responsible: document.getElementById('form-responsible').value,
        start: document.getElementById('form-start').value,
        end: document.getElementById('form-end').value,
        duration: document.getElementById('form-duration').value,
        status: document.getElementById('form-status').value,
        remarks: document.getElementById('form-remarks').value
    };

    if (id) {
        // Update
        const idx = appData.findIndex(d => d.id == id);
        appData[idx] = { ...appData[idx], ...taskObj };
        showToast("Activity updated successfully!");
    } else {
        // Create
        const newId = appData.length > 0 ? Math.max(...appData.map(d => d.id)) + 1 : 1;
        appData.push({ id: newId, ...taskObj });
        showToast("Activity created successfully!");
    }
    
    saveData();
    closeModal();
}

window.editActivity = openModal;
window.deleteActivity = function(id) {
    if (confirm("Are you sure you want to delete this activity?")) {
        appData = appData.filter(d => d.id !== id);
        saveData();
        showToast("Activity deleted.");
    }
}

function getStatusColor(status) {
    status = status.toLowerCase();
    if (status.includes('valid') || status.includes('close') || status.includes('done')) return '#238636'; // success
    if (status.includes('plan') || status.includes('prep') || status.includes('source')) return '#1f6feb'; // planned
    if (status.includes('progress') || status.includes('dev')) return '#8957e5'; // in progress
    if (status.includes('pend') || status.includes('submit')) return '#d29922'; // pending/warning
    return '#57606a'; // default grey
}

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appData, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "meditech_launch_data.json");
    dlAnchorElem.click();
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (Array.isArray(data)) {
                appData = data;
                saveData();
                showToast("Data imported successfully!");
            }
        } catch(err) {
            alert("Error parsing JSON file");
        }
    };
    reader.readAsText(file);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => { toast.classList.add('hidden'); }, 3000);
}
