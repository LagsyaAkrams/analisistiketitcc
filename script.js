const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwDlHdvMRXT7fiQqVbGLJE6jdRqe4fRvytwAszR4AwF4nZGXmT-o2ecXDlXzSaYHZFj/exec';
const APPS = ['Otimon', 'Appman', 'Cloudera', 'Elastic'];
const APP_COLORS = {
    'Otimon': '#0ea5e9',
    'Appman': '#10b981',
    'Cloudera': '#f59e0b',
    'Elastic': '#a855f7'
};

let allData = [];
let monthlyTrendInstance = null;
let appShareInstance = null;
let teamChartInstance = null;

// ===== Dark Mode Management =====
function applySavedTheme() {
    const saved = localStorage.getItem('itcc-theme');
    const html = document.documentElement;
    if (saved === 'dark') {
        html.classList.add('dark');
        document.getElementById('themeIcon').innerText = '☀️';
        document.getElementById('themeText').innerText = 'Light';
    } else {
        html.classList.remove('dark');
        document.getElementById('themeIcon').innerText = '🌙';
        document.getElementById('themeText').innerText = 'Dark';
    }
}

function toggleDarkMode() {
    const html = document.documentElement;
    const isDark = html.classList.toggle('dark');
    localStorage.setItem('itcc-theme', isDark ? 'dark' : 'light');
    document.getElementById('themeIcon').innerText = isDark ? '☀️' : '🌙';
    document.getElementById('themeText').innerText = isDark ? 'Light' : 'Dark';

    // Render ulang grafik agar warna label & grid menyesuaikan tema
    if (allData.length > 0) {
        renderDashboard();
    }
}

function getChartColors() {
    const isDark = document.documentElement.classList.contains('dark');
    return {
        textColor: isDark ? '#cbd5e1' : '#334155',
        gridColor: isDark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(148, 163, 184, 0.25)'
    };
}

// ===== Data & Dashboard Functions =====
function normalizeApp(name) {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('otimon')) return 'Otimon';
    if (lower.includes('appman')) return 'Appman';
    if (lower.includes('cloudera')) return 'Cloudera';
    if (lower.includes('elastic')) return 'Elastic';
    return 'Lainnya';
}

async function fetchData() {
    const tableBody = document.getElementById('tableBody');
    tableBody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-slate-400">Mengambil data dari Google Sheets...</td></tr>';

    try {
        const response = await fetch(SCRIPT_URL);
        allData = await response.json();
        populateMonthFilter(allData);
        renderDashboard();
    } catch (error) {
        console.error('Error:', error);
        tableBody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-red-500">Gagal memuat data. Pastikan URL Apps Script sudah benar dan di-deploy sebagai Anyone.</td></tr>';
    }
}

function populateMonthFilter(data) {
    const select = document.getElementById('filterBulan');
    const currentVal = select.value;
    const months = [...new Set(data.map(d => d['Bulan']).filter(Boolean))];
    
    select.innerHTML = '<option value="Semua">Semua Bulan</option>';
    months.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        select.appendChild(opt);
    });
    if (months.includes(currentVal)) select.value = currentVal;
}

function renderDashboard() {
    const selectedMonth = document.getElementById('filterBulan').value;
    const filteredData = selectedMonth === 'Semua' 
        ? allData 
        : allData.filter(d => d['Bulan'] === selectedMonth);

    const appCounts = { Otimon: 0, Appman: 0, Cloudera: 0, Elastic: 0 };
    const teamCounts = {};

    filteredData.forEach(item => {
        const app = normalizeApp(item['Kategori / Sistem']);
        if (appCounts[app] !== undefined) appCounts[app]++;
        const team = item['Tim Eskalasi'] || 'Lainnya';
        teamCounts[team] = (teamCounts[team] || 0) + 1;
    });

    const total = filteredData.length;
    document.getElementById('totalTiket').innerText = total;

    APPS.forEach(app => {
        const count = appCounts[app];
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        document.getElementById(`count${app}`).innerText = count;
        document.getElementById(`pct${app}`).innerText = `${pct}%`;
    });

    let topApp = '-';
    let maxCount = 0;
    APPS.forEach(app => {
        if (appCounts[app] > maxCount) {
            maxCount = appCounts[app];
            topApp = app;
        }
    });
    const topPct = total > 0 ? Math.round((maxCount / total) * 100) : 0;
    document.getElementById('topAppTitle').innerText = maxCount > 0 ? `${topApp} (${maxCount} Tiket)` : 'Belum ada data';
    document.getElementById('topAppDesc').innerText = maxCount > 0 
        ? `Menyumbang ${topPct}% dari total tiket pada periode ${selectedMonth === 'Semua' ? 'keseluruhan' : selectedMonth}.`
        : '-';

    let rowsHtml = '';
    filteredData.forEach(item => {
        const statusBadge = String(item['Status']).toLowerCase() === 'closed'
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';

        rowsHtml += `
            <tr class="hover:bg-blue-50/50 dark:hover:bg-slate-700/50">
                <td class="p-3.5 font-semibold text-blue-700 dark:text-sky-400">${item['ID Tiket'] || '-'}</td>
                <td class="p-3.5">${item['Tanggal'] ? new Date(item['Tanggal']).toLocaleDateString('id-ID') : '-'}</td>
                <td class="p-3.5">${item['Bulan'] || '-'}</td>
                <td class="p-3.5 font-semibold">${normalizeApp(item['Kategori / Sistem'])}</td>
                <td class="p-3.5">${item['Tim Eskalasi'] || '-'}</td>
                <td class="p-3.5"><span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadge}">${item['Status'] || '-'}</span></td>
                <td class="p-3.5">${item['Durasi (Menit)'] || 0}</td>
            </tr>
        `;
    });
    document.getElementById('tableBody').innerHTML = rowsHtml || '<tr><td colspan="7" class="p-4 text-center text-slate-400">Tidak ada data.</td></tr>';

    renderMonthlyStatsAndTrend(allData);
    renderSideCharts(appCounts, teamCounts);
}

function renderMonthlyStatsAndTrend(data) {
    const months = [...new Set(data.map(d => d['Bulan']).filter(Boolean))];
    const matrix = {};
    APPS.forEach(app => {
        matrix[app] = {};
        months.forEach(m => matrix[app][m] = 0);
    });

    data.forEach(item => {
        const m = item['Bulan'];
        const app = normalizeApp(item['Kategori / Sistem']);
        if (m && matrix[app]) matrix[app][m]++;
    });

    let statsHtml = '';
    APPS.forEach(app => {
        const values = months.map(m => matrix[app][m]);
        const total = values.reduce((a, b) => a + b, 0);
        const avg = months.length > 0 ? (total / months.length).toFixed(1) : 0;
        const min = values.length > 0 ? Math.min(...values) : 0;
        const max = values.length > 0 ? Math.max(...values) : 0;

        statsHtml += `
            <tr class="hover:bg-blue-50/50 dark:hover:bg-slate-700/50">
                <td class="p-3.5 font-bold" style="color:${APP_COLORS[app]}">${app}</td>
                <td class="p-3.5 font-semibold">${total}</td>
                <td class="p-3.5">${avg} tiket/bln</td>
                <td class="p-3.5 text-slate-600 dark:text-slate-300">${min}</td>
                <td class="p-3.5 text-slate-600 dark:text-slate-300">${max}</td>
            </tr>
        `;
    });
    document.getElementById('statsBody').innerHTML = statsHtml;

    const { textColor, gridColor } = getChartColors();

    if (monthlyTrendInstance) monthlyTrendInstance.destroy();
    monthlyTrendInstance = new Chart(document.getElementById('monthlyTrendChart'), {
        type: 'line',
        data: {
            labels: months,
            datasets: APPS.map(app => ({
                label: app,
                data: months.map(m => matrix[app][m]),
                borderColor: APP_COLORS[app],
                backgroundColor: APP_COLORS[app] + '22',
                tension: 0.35,
                fill: false,
                borderWidth: 2.5,
                pointRadius: 4,
                pointHoverRadius: 6
            }))
        },
        options: {
            responsive: true,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { labels: { color: textColor } }
            },
            scales: {
                x: {
                    ticks: { color: textColor },
                    grid: { color: gridColor }
                },
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1, color: textColor },
                    grid: { color: gridColor }
                }
            }
        }
    });
}

function renderSideCharts(appCounts, teamCounts) {
    const { textColor, gridColor } = getChartColors();

    if (appShareInstance) appShareInstance.destroy();
    if (teamChartInstance) teamChartInstance.destroy();

    appShareInstance = new Chart(document.getElementById('appShareChart'), {
        type: 'doughnut',
        data: {
            labels: APPS,
            datasets: [{
                data: APPS.map(a => appCounts[a]),
                backgroundColor: APPS.map(a => APP_COLORS[a]),
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { labels: { color: textColor } }
            }
        }
    });

    teamChartInstance = new Chart(document.getElementById('teamChart'), {
        type: 'bar',
        data: {
            labels: Object.keys(teamCounts),
            datasets: [{
                label: 'Jumlah Tiket',
                data: Object.values(teamCounts),
                backgroundColor: '#2563eb',
                hoverBackgroundColor: '#38bdf8',
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    ticks: { color: textColor },
                    grid: { color: gridColor }
                },
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1, color: textColor },
                    grid: { color: gridColor }
                }
            }
        }
    });
}

document.getElementById('filterBulan').addEventListener('change', renderDashboard);
window.onload = () => {
    applySavedTheme();
    fetchData();
};
