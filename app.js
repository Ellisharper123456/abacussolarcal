// ==========================================
// SOLAR PANEL CALCULATOR - Main Application
// ==========================================

// Configuration
const CONFIG = {
    // Google Sheets API Configuration
    // Replace these with your own values
    GOOGLE_SHEETS_URL: 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE',
    
    // Solar calculation constants for UK
    PANEL_DIMENSIONS: {
        width: 1.134, // meters (actual: 1134mm)
        height: 1.757, // meters (actual: 1757mm)
        area: 1.992 // square meters per panel (1.757 x 1.134)
    },
    COVERAGE_FACTOR: 0.70, // 70% of roof area usable (accounting for spacing, edges, obstacles)
    PEAK_SUN_HOURS: 3.2, // Average daily peak sun hours for UK
    SYSTEM_EFFICIENCY: 0.85, // 85% system efficiency accounting for losses
    CO2_PER_KWH: 0.233, // kg of CO₂ per kWh (UK grid 2025)
    ELECTRICITY_INCREASE: 0.05, // 5% annual electricity price increase (UK average)
    SYSTEM_COST_PER_WATT: 1.06, // UK pricing: £4,750 for 10 panels (4.5kW) = ~£1.06/W
    BATTERY_COSTS: {
        5: 3500,
        10: 6500,
        15: 9000
    },
    BATTERY_EFFICIENCY: 0.90 // 90% round-trip efficiency
};

// Global state
let state = {
    map: null,
    drawnItems: null,
    drawControl: null,
    currentAddress: '',
    roofArea: 0,
    calculations: null,
    userLocation: null
};

// ==========================================
// INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('App initializing...');
    
    // Initialize components
    initializeMap();
    attachEventListeners();
    setupMobileResponsiveness();
    setupProgressTracking();
    tryGetUserLocation();
    
    // Ensure all sticky navs are hidden initially
    hideAllStickyNavs();
    
    // Initialize step tracking
    updateStepIndicator(1);
    updateProgressBar(25);
    
    console.log('Solar Calculator initialized successfully');
});

// ==========================================
// MOBILE & RESPONSIVE FUNCTIONS
// ==========================================

function setupMobileResponsiveness() {
    // Handle mobile-specific behaviors
    if (window.innerWidth <= 768) {
        // Add mobile-specific classes
        document.body.classList.add('mobile');
        
        // Adjust map height for mobile
        const mapContainer = document.getElementById('map');
        if (mapContainer) {
            mapContainer.style.height = '350px';
        }
        
        // Setup sticky headers for mobile
        setupMobileStickyHeaders();
        
        // Setup mobile progress bar
        setupMobileProgressBar();
    }
    
    // Handle viewport changes
    window.addEventListener('resize', debounce(handleViewportChange, 250));
}

function setupMobileStickyHeaders() {
    const steps = document.querySelector('.steps');
    const progressContainer = document.querySelector('.progress-container');
    const calculatorCard = document.querySelector('.calculator-card');
    
    // Mobile sticky behavior will be handled by CSS and step navigation
    if (steps && progressContainer && calculatorCard) {
        console.log('Mobile sticky headers configured');
    }
}

function handleViewportChange() {
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile && !document.body.classList.contains('mobile')) {
        document.body.classList.add('mobile');
        // Adjust map if it exists
        if (state.map) {
            setTimeout(() => state.map.invalidateSize(), 100);
        }
        // Setup mobile progress if not already done
        if (!state.mobileProgressActive) {
            setupMobileProgressBar();
        }
    } else if (!isMobile && document.body.classList.contains('mobile')) {
        document.body.classList.remove('mobile');
        if (state.map) {
            setTimeout(() => state.map.invalidateSize(), 100);
        }
        // Hide mobile progress on desktop
        hideMobileProgress();
    }
    
    // Update mobile progress visibility based on current step
    const activeStep = document.querySelector('.calculator-step.active');
    if (activeStep) {
        const stepNumber = parseInt(activeStep.id.replace('step', ''));
        if (!isNaN(stepNumber)) {
            updateMobileProgress(stepNumber);
        }
    }
    
    // Handle popup visibility based on viewport
    manageMobilePopups(isMobile);
}

function setupProgressTracking() {
    // Track form completion and user interaction
    const progressBar = document.getElementById('progressBar');
    if (progressBar) {
        progressBar.style.width = '25%'; // Start at 25%
    }
}

function hideAllStickyNavs() {
    ['stickyNav1', 'stickyNav2', 'stickyNav3'].forEach(id => {
        const nav = document.getElementById(id);
        if (nav) nav.style.display = 'none';
    });
}

// Utility function for debouncing
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ==========================================
// MOBILE & UI HELPER FUNCTIONS
// ==========================================

function showStickyNav1() {
    const stickyNav1 = document.getElementById('stickyNav1');
    if (stickyNav1 && state.roofArea > 0) {
        const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
        const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
        
        const stickyPanelCount = document.getElementById('stickyPanelCount');
        const stickyNextBtn = document.getElementById('stickyNextBtn');
        
        if (stickyPanelCount) {
            stickyPanelCount.textContent = panelCount;
        }
        if (stickyNextBtn) {
            stickyNextBtn.disabled = false;
        }
        
        stickyNav1.style.display = 'block';
        console.log('Showing sticky nav 1 with', panelCount, 'panels');
    }
}

function hideStickyNav1() {
    const stickyNav1 = document.getElementById('stickyNav1');
    if (stickyNav1) {
        stickyNav1.style.display = 'none';
    }
}

function showDrawingControls() {
    const drawingControls = document.getElementById('drawingControls');
    if (drawingControls) {
        drawingControls.style.display = 'block';
    }
}

function hideDrawingControls() {
    const drawingControls = document.getElementById('drawingControls');
    if (drawingControls) {
        drawingControls.style.display = 'none';
    }
}

function showUserMessage(message, type = 'info') {
    console.log(`${type.toUpperCase()}: ${message}`);
    
    // You can implement a toast notification system here
    // For now, we'll use a simple alert for critical errors
    if (type === 'error') {
        alert(message);
    }
}

function showNotification(message, type = 'info') {
    console.log(`Notification [${type}]: ${message}`);
    
    const isMobile = window.innerWidth <= 768;
    const toast = document.createElement('div');
    
    if (isMobile) {
        // Mobile: Add notification below map
        const mobileContainer = document.getElementById('mobileNotificationContainer');
        if (mobileContainer) {
            toast.className = `mobile-notification notification-${type}`;
            toast.innerHTML = message; // Use innerHTML to support HTML in messages
            
            mobileContainer.appendChild(toast);
            
            // Auto remove after 4 seconds on mobile
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.style.animation = 'slideInMobile 0.3s ease-out reverse';
                    setTimeout(() => {
                        if (toast.parentNode) {
                            toast.parentNode.removeChild(toast);
                        }
                    }, 300);
                }
            }, 4000);
            
            // Click to dismiss
            toast.addEventListener('click', () => {
                if (toast.parentNode) {
                    toast.style.animation = 'slideInMobile 0.3s ease-out reverse';
                    setTimeout(() => {
                        if (toast.parentNode) {
                            toast.parentNode.removeChild(toast);
                        }
                    }, 300);
                }
            });
            
            return;
        }
    }
    
    // Desktop: Use fixed positioned notifications
    toast.className = `desktop-notification notification-${type}`;
    toast.innerHTML = message; // Use innerHTML to support HTML in messages
    
    document.body.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.animation = 'slideInDesktop 0.3s ease-out reverse';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }
    }, 5000);
    
    // Click to dismiss
    toast.addEventListener('click', () => {
        if (toast.parentNode) {
            toast.style.animation = 'slideInDesktop 0.3s ease-out reverse';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }
    });
}

function showLoading(show = true) {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        if (show) {
            loadingOverlay.classList.add('active');
        } else {
            loadingOverlay.classList.remove('active');
        }
    }
}

// ==========================================
// MAP FUNCTIONS
// ==========================================

function initializeMap() {
    try {
        // Initialize Leaflet map with UK-wide view initially
        state.map = L.map('map', {
            zoomControl: true,
            maxZoom: 20,
            minZoom: 6,
            tap: false, // Disable tap handler to prevent conflicts on mobile
            touchZoom: true,
            doubleClickZoom: true,
            scrollWheelZoom: true,
            boxZoom: true,
            keyboard: true,
            dragging: true
        }).setView([54.5, -3.0], 6); // Center on UK

        // Initialize drawing layer
        state.drawnItems = new L.FeatureGroup();
        state.map.addLayer(state.drawnItems);

        // Add satellite layer as default (better for roof viewing)
        const satellite = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
            attribution: '© Google',
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
        }).addTo(state.map);
        
        // Fallback satellite option
        const satelliteEsri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles © Esri',
            maxZoom: 19
        });

        // Add street layer as option
        const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        });

        // Add layer control only on desktop
        if (window.innerWidth > 768) {
            const baseMaps = {
                "Satellite": satellite,
                "Satellite (Esri)": satelliteEsri,
                "Street": street
            };
            L.control.layers(baseMaps).addTo(state.map);
        }
        
        // Setup drawing controls
        setupDrawingControls();
        
        // Force map to render properly
        setTimeout(() => {
            if (state.map) {
                state.map.invalidateSize();
                console.log('Map initialized successfully');
            }
        }, 300);
        
    } catch (error) {
        console.error('Failed to initialize map:', error);
        showUserMessage('Failed to load map. Please refresh the page.', 'error');
    }
}

function setupDrawingControls() {
    // Drawing control configuration - hidden from map, we'll use custom buttons
    const drawControl = new L.Control.Draw({
        position: 'topright',
        draw: {
            polygon: {
                allowIntersection: true, // Allow intersections to prevent false positives
                drawError: {
                    color: '#dc2626',
                    message: '<strong>Oops!</strong> Lines cannot cross each other. Please try again.'
                },
                shapeOptions: {
                    color: '#2563eb',
                    fillColor: '#2563eb',
                    fillOpacity: 0.2,
                    weight: 3
                },
                showArea: true,
                metric: true
            },
            rectangle: {
                shapeOptions: {
                    color: '#2563eb',
                    fillColor: '#2563eb',
                    fillOpacity: 0.2,
                    weight: 3
                },
                showArea: true,
                metric: true
            },
            circle: false,
            circlemarker: false,
            marker: false,
            polyline: false
        },
        edit: {
            featureGroup: state.drawnItems,
            remove: false // Disable default remove to use our custom clear button
        }
    });

    // Add control but hide it - we'll use our custom buttons instead
    state.map.addControl(drawControl);
    state.drawControl = drawControl;
    
    // Hide the default Leaflet draw toolbar since it's confusing
    setTimeout(() => {
        const drawToolbar = document.querySelector('.leaflet-draw-toolbar');
        if (drawToolbar) {
            drawToolbar.style.display = 'none';
        }
    }, 100);

    // Drawing event handlers
    state.map.on(L.Draw.Event.CREATED, function (event) {
        const layer = event.layer;
        state.drawnItems.addLayer(layer);
        
        // Calculate area
        const area = calculateShapeArea(layer);
        state.roofArea = area;
        
        // Update displays
        updateRoofInfo();
        showStickyNav1();
        
        // Show clear button and hide help
        const clearBtn = document.getElementById('clearDrawingBtn');
        if (clearBtn) {
            clearBtn.style.display = 'flex';
        }
        hideDrawingHelp();
        
        // Re-enable drawing buttons
        toggleDrawingButtons(true);
        
        // Show success message
        const panelCount = Math.floor((area * CONFIG.COVERAGE_FACTOR) / CONFIG.PANEL_DIMENSIONS.area);
        showNotification(`Great! Roof area: ${area.toFixed(0)}m² - Estimated ${panelCount} solar panels`, 'success');
        
        console.log(`Roof area drawn: ${area.toFixed(2)} m²`);
    });

    state.map.on(L.Draw.Event.DELETED, function (event) {
        state.roofArea = 0;
        updateRoofInfo();
        hideStickyNav1();
        
        // Hide clear button
        const clearBtn = document.getElementById('clearDrawingBtn');
        if (clearBtn) {
            clearBtn.style.display = 'none';
        }
        hideDrawingHelp();
        toggleDrawingButtons(true);
    });

    state.map.on(L.Draw.Event.DRAWSTART, function (event) {
        // Hide any existing notifications when starting to draw
        hideDrawingHelp();
    });

    state.map.on(L.Draw.Event.DRAWSTOP, function (event) {
        // Re-enable buttons when drawing stops (cancelled or completed)
        toggleDrawingButtons(true);
        hideDrawingHelp();
    });

    state.map.on(L.Draw.Event.EDITED, function (event) {
        const layers = event.layers;
        let totalArea = 0;
        
        layers.eachLayer(function (layer) {
            totalArea += calculateShapeArea(layer);
        });
        
        state.roofArea = totalArea;
        updateRoofInfo();
        
        // Update success message
        const panelCount = Math.floor((totalArea * CONFIG.COVERAGE_FACTOR) / CONFIG.PANEL_DIMENSIONS.area);
        showNotification(`Updated! Roof area: ${totalArea.toFixed(0)}m² - Estimated ${panelCount} solar panels`, 'success');
    });
}

function tryGetUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                state.userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                state.map.setView([state.userLocation.lat, state.userLocation.lng], 15);
            },
            (error) => {
                console.log('Geolocation not available or denied');
            }
        );
    }
}

// ==========================================
// ADDRESS SEARCH
// ==========================================

async function searchAddress() {
    const address = document.getElementById('addressSearch').value.trim();
    
    if (!address) {
        showNotification('Please enter an address', 'warning');
        return;
    }

    showLoading(true);

    try {
        // Use Nominatim API for geocoding (free)
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
        );
        
        const data = await response.json();

        if (data && data.length > 0) {
            const location = data[0];
            const lat = parseFloat(location.lat);
            const lon = parseFloat(location.lon);

            // Zoom to high level for detailed roof view (19 shows more context)
            state.map.setView([lat, lon], 19);
            
            // Try to load higher zoom if available
            setTimeout(() => {
                const zoom = state.map.getZoom();
                if (zoom < 19) {
                    state.map.setZoom(18);
                }
            }, 1000);
            
            // Add marker
            const marker = L.marker([lat, lon]).addTo(state.map);
            
            // Only show popup on desktop, not mobile
            if (window.innerWidth > 768) {
                marker.bindPopup(location.display_name).openPopup();
            } else {
                // On mobile, just bind the popup but don't open it automatically
                marker.bindPopup(location.display_name);
            }

            state.currentAddress = location.display_name;
            
            // Show drawing controls and initialize drawing
            document.getElementById('drawingControls').style.display = 'flex';
            initializeDrawingTool();
            
            // Make progress bar and steps sticky on mobile after address found
            if (window.innerWidth <= 768) {
                const progressContainer = document.querySelector('.progress-container');
                const steps = document.querySelector('.steps');
                const calculatorCard = document.querySelector('.calculator-card');
                
                if (progressContainer) progressContainer.classList.add('sticky');
                if (steps) steps.classList.add('sticky');
                if (calculatorCard) calculatorCard.classList.add('with-sticky-header');
                
                // Show initial sticky nav with instruction
                const stickyNav1 = document.getElementById('stickyNav1');
                if (stickyNav1) {
                    const stickyPanelCount = document.getElementById('stickyPanelCount');
                    const stickyNextBtn = document.getElementById('stickyNextBtn');
                    
                    // Update to show instruction
                    if (stickyPanelCount) stickyPanelCount.textContent = '0';
                    if (stickyNextBtn) stickyNextBtn.disabled = true;
                    
                    stickyNav1.style.display = 'block';
                }
                
                console.log('Mobile: Made progress bar and steps sticky after address search, showing initial sticky nav');
            }
            
            showNotification('Address found! Click "Draw Rectangle" for the easiest option, or use "Draw Custom Shape" for complex roofs.', 'success');
            updateStepIndicator(1);
        } else {
            showNotification('Address not found. Please try a different search.', 'error');
        }
    } catch (error) {
        console.error('Geocoding error:', error);
        showNotification('Error searching address. Please try again.', 'error');
    } finally {
        showLoading(false);
    }
}

// ==========================================
// ROOF DRAWING
// ==========================================

function initializeDrawingTool() {
    // Clear any existing drawings
    state.drawnItems.clearLayers();
    
    // Remove previous draw control if exists
    if (state.drawControl) {
        state.map.removeControl(state.drawControl);
    }

    // Check if Leaflet.draw is loaded
    if (typeof L.Control.Draw === 'undefined') {
        console.error('Leaflet.draw not loaded');
        showNotification('Drawing library not loaded. Please refresh the page.', 'error');
        return;
    }

    // Create draw control with enabled drawing tools
    state.drawControl = new L.Control.Draw({
        position: 'topright',
        draw: {
            polygon: {
                allowIntersection: true, // Allow intersections to prevent false positives
                showArea: true,
                metric: ['km', 'm'],
                shapeOptions: {
                    color: '#f59e0b',
                    weight: 3,
                    fillOpacity: 0.4
                },
                drawError: {
                    color: '#ef4444',
                    timeout: 1000
                }
            },
            polyline: false,
            rectangle: {
                showArea: true,
                metric: ['km', 'm'],
                shapeOptions: {
                    color: '#f59e0b',
                    weight: 3,
                    fillOpacity: 0.4
                }
            },
            circle: false,
            marker: false,
            circlemarker: false
        },
        edit: false // Disable edit tools to remove extra icons
    });

    state.map.addControl(state.drawControl);

    // Handle drawing events
    state.map.on(L.Draw.Event.CREATED, (e) => {
        state.drawnItems.clearLayers();
        state.drawnItems.addLayer(e.layer);
        calculateRoofArea(e.layer);
        showNotification('Roof area drawn successfully!', 'success');
    });

    state.map.on(L.Draw.Event.EDITED, (e) => {
        e.layers.eachLayer((layer) => {
            calculateRoofArea(layer);
        });
        showNotification('Roof area updated!', 'success');
    });

    state.map.on(L.Draw.Event.DELETED, () => {
        state.roofArea = 0;
        updateRoofDisplay();
        showNotification('Roof area cleared', 'info');
    });
    
    console.log('Drawing tool initialized successfully');
}

function calculateRoofArea(layer) {
    let area = 0;

    if (layer instanceof L.Polygon || layer instanceof L.Rectangle) {
        // Calculate area in square meters
        const latlngs = layer.getLatLngs()[0];
        area = L.GeometryUtil.geodesicArea(latlngs);
    }

    state.roofArea = area;
    updateRoofDisplay();
}

// Fix for missing GeometryUtil
L.GeometryUtil = L.GeometryUtil || {};
L.GeometryUtil.geodesicArea = function(latLngs) {
    const pointsCount = latLngs.length;
    let area = 0.0;
    const earthRadius = 6378137; // meters

    if (pointsCount > 2) {
        for (let i = 0; i < pointsCount; i++) {
            const p1 = latLngs[i];
            const p2 = latLngs[(i + 1) % pointsCount];
            area += (p2.lng - p1.lng) * Math.PI / 180 * 
                    (2 + Math.sin(p1.lat * Math.PI / 180) + 
                     Math.sin(p2.lat * Math.PI / 180));
        }
        area = Math.abs(area * earthRadius * earthRadius / 2.0);
    }

    return area;
};

function updateRoofDisplay() {
    const roofAreaDisplay = document.getElementById('roofAreaDisplay');
    const panelCountDisplay = document.getElementById('panelCountDisplay');
    const roofAreaDisplay2 = document.getElementById('roofAreaDisplay2');
    const panelCountDisplay2 = document.getElementById('panelCountDisplay2');
    const systemSizeDisplay = document.getElementById('systemSizeDisplay');
    const roofInfoBox = document.getElementById('roofInfoBox');
    const stickyNav1 = document.getElementById('stickyNav1');
    const stickyPanelCount = document.getElementById('stickyPanelCount');

    console.log('updateRoofDisplay called - roofArea:', state.roofArea);

    if (state.roofArea > 0) {
        const areaText = `${state.roofArea.toFixed(2)} m²`;
        roofAreaDisplay.textContent = areaText;
        if (roofAreaDisplay2) roofAreaDisplay2.textContent = areaText;
        
        // Calculate estimated panels
        const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
        const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
        const panelSize = parseInt(document.getElementById('panelSize').value);
        const systemSize = (panelCount * panelSize) / 1000; // in kW

        panelCountDisplay.textContent = panelCount;
        if (panelCountDisplay2) panelCountDisplay2.textContent = panelCount;
        systemSizeDisplay.textContent = `${systemSize.toFixed(2)} kW`;
        
        stickyPanelCount.textContent = panelCount;
        
        // Update step 2 sticky nav panel count as well
        const stickyPanelCount2 = document.getElementById('stickyPanelCount2');
        if (stickyPanelCount2) stickyPanelCount2.textContent = panelCount;
        
        // Enable the continue button
        const stickyNextBtn = document.getElementById('stickyNextBtn');
        if (stickyNextBtn) stickyNextBtn.disabled = false;

        // Show info box and sticky nav
        roofInfoBox.style.display = 'block';
        stickyNav1.style.display = 'block';
        
        console.log('Roof drawn! Showing stickyNav1, panel count:', panelCount);
    } else {
        roofAreaDisplay.textContent = '-';
        if (roofAreaDisplay2) roofAreaDisplay2.textContent = '-';
        panelCountDisplay.textContent = '-';
        if (panelCountDisplay2) panelCountDisplay2.textContent = '-';
        systemSizeDisplay.textContent = '-';
        roofInfoBox.style.display = 'none';
        stickyNav1.style.display = 'none';
        
        console.log('No roof area - hiding stickyNav1');
    }
}

function clearDrawing() {
    if (state.drawnItems) {
        state.drawnItems.clearLayers();
        state.roofArea = 0;
        updateRoofInfo();
        hideStickyNav1();
        
        // Hide clear button since there's nothing to clear now
        const clearBtn = document.getElementById('clearDrawingBtn');
        if (clearBtn) {
            clearBtn.style.display = 'none';
        }
        
        // Hide help text
        hideDrawingHelp();
        
        // Re-enable drawing buttons
        toggleDrawingButtons(true);
        
        showNotification('Drawing cleared! Ready to draw your roof again.', 'success');
        console.log('Drawing cleared');
    }
}

// ==========================================
// CALCULATIONS
// ==========================================

function calculateSystem() {
    if (state.roofArea === 0) {
        showNotification('Please draw your roof area first', 'warning');
        return;
    }

    // Get configuration values
    const panelSize = parseInt(document.getElementById('panelSize').value);
    const electricityRatePence = parseFloat(document.getElementById('electricityRate').value);
    const electricityRate = electricityRatePence / 100; // Convert pence to pounds
    const averageBill = parseFloat(document.getElementById('averageBill').value);
    const roofOrientation = parseFloat(document.getElementById('roofOrientation').value);
    const roofTilt = parseFloat(document.getElementById('roofTilt').value);
    const batterySize = parseFloat(document.getElementById('batteryStorage').value);

    // Calculate system specifications
    const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
    const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
    const systemSize = (panelCount * panelSize) / 1000; // kW

    // Calculate annual generation (adjusted for UK)
    const annualGeneration = systemSize * 
                            CONFIG.PEAK_SUN_HOURS * 
                            365 * 
                            CONFIG.SYSTEM_EFFICIENCY * 
                            roofOrientation * 
                            roofTilt;

    // Calculate financial metrics in GBP
    const systemCost = systemSize * 1000 * CONFIG.SYSTEM_COST_PER_WATT;
    const batteryCost = batterySize > 0 ? CONFIG.BATTERY_COSTS[batterySize] : 0;
    const totalCost = systemCost + batteryCost;
    
    // Battery increases self-consumption from ~30% to ~70%
    const selfConsumptionRate = batterySize > 0 ? 0.70 : 0.30;
    const selfConsumedEnergy = annualGeneration * selfConsumptionRate;
    
    // Export rate (UK SEG) - approximately 15p per kWh
    const exportRate = 0.15;
    const exportedEnergy = annualGeneration * (1 - selfConsumptionRate);
    const exportIncome = exportedEnergy * exportRate;
    
    // Total annual savings = self-consumed value + export income
    const annualSavings = (selfConsumedEnergy * electricityRate) + exportIncome;
    
    const paybackPeriod = totalCost / annualSavings;

    // Calculate 20-year savings with electricity price increase and export income
    let totalSavings = 0;
    for (let year = 1; year <= 20; year++) {
        const yearRate = electricityRate * Math.pow(1 + CONFIG.ELECTRICITY_INCREASE, year - 1);
        const yearExportRate = exportRate * Math.pow(1 + CONFIG.ELECTRICITY_INCREASE, year - 1);
        totalSavings += (selfConsumedEnergy * yearRate) + (exportedEnergy * yearExportRate);
    }
    const net20YearSavings = totalSavings - totalCost;

    // Calculate CO2 offset
    const co2Offset = (annualGeneration * CONFIG.CO2_PER_KWH) / 1000; // tonnes

    // Store calculations
    state.calculations = {
        panelCount,
        systemSize: systemSize.toFixed(2),
        systemCost: systemCost.toFixed(0),
        batteryCost: batteryCost,
        batterySize: batterySize,
        totalCost: totalCost.toFixed(0),
        annualGeneration: annualGeneration.toFixed(0),
        annualSavings: annualSavings.toFixed(0),
        paybackPeriod: paybackPeriod.toFixed(1),
        net20YearSavings: net20YearSavings.toFixed(0),
        co2Offset: co2Offset.toFixed(1),
        // Store configuration for lead form
        config: {
            panelSize,
            electricityRate: electricityRatePence,
            averageBill,
            roofOrientation,
            roofTilt,
            batterySize,
            roofArea: state.roofArea.toFixed(2)
        }
    };

    displayResults();
    navigateToStep(3);
}

function displayResults() {
    const calc = state.calculations;

    document.getElementById('resultSystemSize').textContent = `${calc.systemSize} kW`;
    document.getElementById('resultPanelCount').textContent = calc.panelCount;
    document.getElementById('resultCost').textContent = `£${parseInt(calc.totalCost).toLocaleString()}`;
    
    // Show battery info if included
    const batteryInfo = document.getElementById('resultBatteryInfo');
    if (calc.batterySize > 0) {
        batteryInfo.textContent = `Includes ${calc.batterySize}kWh battery`;
        batteryInfo.style.fontSize = '0.85rem';
        batteryInfo.style.color = '#6b7280';
        batteryInfo.style.marginTop = '0.25rem';
    } else {
        batteryInfo.textContent = '';
    }
    
    document.getElementById('resultGeneration').textContent = `${parseInt(calc.annualGeneration).toLocaleString()} kWh`;
    document.getElementById('resultSavings').textContent = `£${parseInt(calc.annualSavings).toLocaleString()}`;
    document.getElementById('resultPayback').textContent = `${calc.paybackPeriod} years`;
    document.getElementById('result25YearSavings').textContent = `£${parseInt(calc.net20YearSavings).toLocaleString()}`;
    document.getElementById('resultCO2').textContent = `${calc.co2Offset} tonnes`;
}

// ==========================================
// FORM HANDLING
// ==========================================

function prepareLeadForm() {
    document.getElementById('propertyAddress').value = state.currentAddress;
    navigateToStep(4);
}

async function submitLeadForm(e) {
    e.preventDefault();

    const formData = {
        firstName: document.getElementById('firstName').value,
        lastName: document.getElementById('lastName').value,
        email: document.getElementById('email').value,
        phone: document.getElementById('phone').value,
        propertyAddress: document.getElementById('propertyAddress').value,
        bestTimeToCall: document.getElementById('bestTimeToCall').value,
        comments: document.getElementById('comments').value,
        timestamp: new Date().toISOString(),
        // Include calculation results
        systemSize: state.calculations.systemSize,
        panelCount: state.calculations.panelCount,
        estimatedCost: state.calculations.systemCost,
        annualGeneration: state.calculations.annualGeneration,
        annualSavings: state.calculations.annualSavings,
        paybackPeriod: state.calculations.paybackPeriod,
        roofArea: state.calculations.config.roofArea,
        // Configuration details
        panelSize: state.calculations.config.panelSize,
        electricityRate: state.calculations.config.electricityRate,
        averageBill: state.calculations.config.averageBill
    };

    showLoading(true);

    try {
        // Send to Google Sheets
        await sendToGoogleSheets(formData);
        
        // Show success message
        document.getElementById('confirmEmail').textContent = formData.email;
        document.getElementById('stepSuccess').style.display = 'block';
        document.getElementById('step4').classList.remove('active');
        
        showNotification('Quote request submitted successfully!', 'success');
    } catch (error) {
        console.error('Submission error:', error);
        showNotification('Error submitting form. Please try again or contact us directly.', 'error');
    } finally {
        showLoading(false);
    }
}

async function sendToGoogleSheets(data) {
    // Check if URL is configured
    if (CONFIG.GOOGLE_SHEETS_URL === 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE') {
        console.warn('Google Sheets URL not configured. Data would be sent:', data);
        // Simulate successful submission for demo
        return new Promise(resolve => setTimeout(resolve, 1000));
    }

    const response = await fetch(CONFIG.GOOGLE_SHEETS_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    });

    // Note: no-cors mode doesn't allow reading the response
    // We assume success if no error is thrown
    return true;
}

// ==========================================
// NAVIGATION
// ==========================================

function navigateToStep(stepNumber) {
    // Update progress bar
    const progressBar = document.getElementById('progressBar');
    if (progressBar) {
        const progress = (stepNumber / 4) * 100;
        progressBar.style.width = progress + '%';
    }
    
    // Update mobile progress bar
    updateMobileProgress(stepNumber);
    
    // Force show mobile progress on step 2+ for mobile devices
    if (stepNumber >= 2) {
        forceShowMobileProgress(stepNumber);
    }
    
    // Hide all steps
    document.querySelectorAll('.calculator-step').forEach(step => {
        step.classList.remove('active');
    });

    // Show target step
    const targetStep = document.getElementById(`step${stepNumber}`);
    if (targetStep) {
        targetStep.classList.add('active');
    }
    
    // Show/hide sticky navs - be explicit about conditions
    const stickyNav1 = document.getElementById('stickyNav1');
    const stickyNav2 = document.getElementById('stickyNav2');
    const stickyNav3 = document.getElementById('stickyNav3');
    
    // Always hide all first
    if (stickyNav1) stickyNav1.style.display = 'none';
    if (stickyNav2) stickyNav2.style.display = 'none';
    if (stickyNav3) stickyNav3.style.display = 'none';
    
    // Show only the appropriate one
    if (stepNumber === 1 && state.roofArea > 0 && stickyNav1) {
        stickyNav1.style.display = 'block';
        console.log('Showing stickyNav1 - roof drawn');
    } else if (stepNumber === 2 && stickyNav2) {
        // Update panel count for step 2 sticky nav before showing
        if (state.roofArea > 0) {
            const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
            const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
            const stickyPanelCount2 = document.getElementById('stickyPanelCount2');
            if (stickyPanelCount2) {
                stickyPanelCount2.textContent = panelCount;
            }
        }
        stickyNav2.style.display = 'block';
        console.log('Showing stickyNav2 - on configuration step');
    } else if (stepNumber === 3 && stickyNav3) {
        stickyNav3.style.display = 'block';
        console.log('Showing stickyNav3 - on results step');
    }
    
    console.log('Step:', stepNumber, '| RoofArea:', state.roofArea, '| Nav1:', stickyNav1?.style.display, 'Nav2:', stickyNav2?.style.display, 'Nav3:', stickyNav3?.style.display);

    // Update step indicator
    updateStepIndicator(stepNumber);

    // Smooth scroll to show calculator card properly
    setTimeout(() => {
        const calculatorCard = document.querySelector('.calculator-card');
        if (calculatorCard) {
            const isMobile = window.innerWidth <= 767;
            const headerHeight = isMobile ? 80 : 80; // Sticky steps on mobile add ~80px
            const topPadding = 20;
            
            // Scroll to show the card from the top with proper spacing
            const cardTop = calculatorCard.getBoundingClientRect().top + window.pageYOffset;
            
            window.scrollTo({ 
                top: Math.max(0, cardTop - headerHeight - topPadding),
                behavior: 'smooth' 
            });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, 100);
}

// Expose navigateToStep globally for onclick handlers
window.navigateToStep = navigateToStep;

function updateStepIndicator(currentStep) {
    // Update step indicator visual state
    document.querySelectorAll('.step').forEach((step, index) => {
        const stepNumber = index + 1;
        step.classList.remove('active', 'completed');
        
        if (stepNumber === currentStep) {
            step.classList.add('active');
        } else if (stepNumber < currentStep) {
            step.classList.add('completed');
        }
    });
}

function updateProgressBar(percentage) {
    const progressBar = document.getElementById('progressBar');
    if (progressBar) {
        progressBar.style.width = percentage + '%';
    }
}

function resetCalculator() {
    // Clear form
    document.getElementById('leadForm').reset();
    
    // Clear map
    state.drawnItems.clearLayers();
    state.roofArea = 0;
    state.currentAddress = '';
    state.calculations = null;
    
    // Reset UI
    document.getElementById('addressSearch').value = '';
    document.getElementById('nextToStep2').disabled = true;
    document.getElementById('calculateBtn').disabled = true;
    updateRoofDisplay();
    
    // Hide success message
    document.getElementById('stepSuccess').style.display = 'none';
    
    // Go to step 1
    navigateToStep(1);
}

// ==========================================
// EVENT LISTENERS
// ==========================================

function attachEventListeners() {
    // Address search
    document.getElementById('searchBtn').addEventListener('click', searchAddress);
    document.getElementById('addressSearch').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchAddress();
    });

    // Navigation buttons
    document.getElementById('stickyNextBtn').addEventListener('click', () => {
        navigateToStep(2);
    });
    
    // Easy drawing buttons
    document.getElementById('drawRectangleBtn').addEventListener('click', () => {
        startDrawing('rectangle');
    });
    
    document.getElementById('drawPolygonBtn').addEventListener('click', () => {
        startDrawing('polygon');
    });
    
    // Clear drawing button - make sure it exists first
    const clearDrawingBtn = document.getElementById('clearDrawingBtn');
    if (clearDrawingBtn) {
        clearDrawingBtn.addEventListener('click', (e) => {
            e.preventDefault();
            clearDrawing();
        });
    }
    
    document.getElementById('stickyBackBtn1').addEventListener('click', () => navigateToStep(1));
    document.getElementById('stickyCalculateBtn').addEventListener('click', calculateSystem);
    
    document.getElementById('calculateBtn').addEventListener('click', calculateSystem);
    
    // Step 3 sticky nav buttons with error handling
    const stickyBackBtn2 = document.getElementById('stickyBackBtn2');
    const stickyGetQuoteBtn = document.getElementById('stickyGetQuoteBtn');
    
    if (stickyBackBtn2) {
        stickyBackBtn2.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Sticky Back Button 2 clicked');
            navigateToStep(2);
        });
    } else {
        console.error('stickyBackBtn2 not found');
    }
    
    if (stickyGetQuoteBtn) {
        stickyGetQuoteBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Sticky Get Quote Button clicked');
            navigateToStep(4);
        });
    } else {
        console.error('stickyGetQuoteBtn not found');
    }
    
    document.getElementById('backToStep3').addEventListener('click', () => navigateToStep(3));
    document.getElementById('leadForm').addEventListener('submit', submitLeadForm);
    
    document.getElementById('startOver').addEventListener('click', resetCalculator);

    // Update calculations when config changes
    const configInputs = ['panelSize', 'electricityRate', 'averageBill', 
                         'roofOrientation', 'roofTilt', 'systemCostPerWatt'];
    
    configInputs.forEach(id => {
        document.getElementById(id).addEventListener('change', updateRoofDisplay);
    });
}

function startDrawing(mode = 'polygon') {
    try {
        // Close any open popups on mobile to prevent interference
        if (window.innerWidth <= 768 && state.map) {
            state.map.closePopup();
        }
        
        // Clear any existing drawings first
        if (state.drawnItems.getLayers().length > 0) {
            clearDrawing();
        }
        
        // Check if Leaflet.draw is available
        if (typeof L.Draw === 'undefined') {
            showNotification('Drawing tool not available. Please refresh the page.', 'error');
            return;
        }
        
        let drawHandler;
        let helpText;
        
        if (mode === 'rectangle') {
            // Rectangle is easier - just click and drag
            drawHandler = new L.Draw.Rectangle(state.map, state.drawControl.options.draw.rectangle);
            helpText = `
                <strong>Drawing Rectangle Mode:</strong><br>
                1️⃣ Click and hold on one corner of your roof<br>
                2️⃣ Drag to the opposite corner<br>
                3️⃣ Release to complete the rectangle<br>
                <em>Perfect for simple rectangular roofs!</em>
            `;
            showNotification('Rectangle mode: Click and drag to create your roof area', 'success');
        } else {
            // Polygon for custom shapes
            drawHandler = new L.Draw.Polygon(state.map, state.drawControl.options.draw.polygon);
            helpText = `
                <strong>Drawing Custom Shape Mode:</strong><br>
                1️⃣ Click to place points around your roof edge<br>
                2️⃣ Continue clicking to trace the outline<br>
                3️⃣ Double-click the final point to finish<br>
                <em>Great for L-shaped or complex roofs!</em>
            `;
            showNotification('Custom shape mode: Click points around your roof outline', 'success');
        }
        
        // Show help text
        showDrawingHelp(helpText);
        
        // Disable drawing buttons while drawing
        toggleDrawingButtons(false);
        
        drawHandler.enable();
        
    } catch (error) {
        console.error('Drawing error:', error);
        showNotification('Error starting drawing. Please refresh the page and try again.', 'error');
    }
}

function showDrawingHelp(helpText) {
    const drawingHelp = document.getElementById('drawingHelp');
    const helpContent = document.getElementById('helpContent');
    
    if (drawingHelp && helpContent) {
        helpContent.innerHTML = helpText;
        drawingHelp.style.display = 'block';
    }
}

function hideDrawingHelp() {
    const drawingHelp = document.getElementById('drawingHelp');
    if (drawingHelp) {
        drawingHelp.style.display = 'none';
    }
}

function toggleDrawingButtons(enabled) {
    const buttons = ['drawRectangleBtn', 'drawPolygonBtn'];
    buttons.forEach(id => {
        const button = document.getElementById(id);
        if (button) {
            button.disabled = !enabled;
            if (enabled) {
                button.style.opacity = '1';
                button.style.pointerEvents = 'auto';
            } else {
                button.style.opacity = '0.6';
                button.style.pointerEvents = 'none';
            }
        }
    });
}

// ==========================================
// PREVIEW MAP FUNCTIONS
// ==========================================

function initializePreviewMap() {
    // Get the center of the drawn roof
    if (!state.drawnItems || state.drawnItems.getLayers().length === 0) return;
    
    const drawnLayer = state.drawnItems.getLayers()[0];
    const bounds = drawnLayer.getBounds();
    const center = bounds.getCenter();
    
    // Clean up existing preview map if it exists
    if (state.previewMap) {
        state.previewMap.remove();
        state.previewMap = null;
    }
    
    // Small delay to ensure container is visible
    setTimeout(() => {
        // Initialize preview map
        state.previewMap = L.map('previewMap', {
            zoomControl: true,
            dragging: true,
            scrollWheelZoom: false,
            doubleClickZoom: false,
            boxZoom: false,
            keyboard: false,
            touchZoom: true
        }).setView([center.lat, center.lng], 20);
        
        // Add satellite layer
        L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
            attribution: 'Satellite imagery',
            maxZoom: 20
        }).addTo(state.previewMap);
        
        // Copy the drawn roof shape
        const roofLayer = L.geoJSON(drawnLayer.toGeoJSON(), {
            style: {
                color: '#f59e0b',
                weight: 3,
                fillOpacity: 0.1
            }
        }).addTo(state.previewMap);
        
        // Add panel visualization
        visualizePanels(drawnLayer);
        
        state.previewMap.fitBounds(bounds, { padding: [30, 30] });
        
        // Force map to render properly
        setTimeout(() => {
            state.previewMap.invalidateSize();
        }, 100);
    }, 200);
}

function visualizePanels(roofLayer) {
    const panelCount = state.calculations.panelCount;
    const bounds = roofLayer.getBounds();
    const center = bounds.getCenter();
    
    // Get the actual polygon coordinates
    let polygonCoords;
    if (roofLayer.getLatLngs) {
        polygonCoords = roofLayer.getLatLngs()[0] || roofLayer.getLatLngs();
    } else {
        // For rectangles
        const ne = bounds.getNorthEast();
        const sw = bounds.getSouthWest();
        const nw = L.latLng(ne.lat, sw.lng);
        const se = L.latLng(sw.lat, ne.lng);
        polygonCoords = [nw, ne, se, sw];
    }
    
    // Calculate dimensions
    const northSouth = bounds.getNorth() - bounds.getSouth();
    const eastWest = bounds.getEast() - bounds.getWest();
    
    // Accurate panel dimensions in degrees
    const metersPerDegLat = 111320;
    const metersPerDegLng = metersPerDegLat * Math.cos(center.lat * Math.PI / 180);
    
    // Panel dimensions: 1757mm x 1134mm
    const panelWidthDeg = 1.134 / metersPerDegLng;  // 1.134m width
    const panelHeightDeg = 1.757 / metersPerDegLat; // 1.757m height
    const spacingDeg = 0.08 / metersPerDegLat; // 8cm spacing between panels
    
    // Calculate grid
    const panelsWide = Math.floor(eastWest / (panelWidthDeg + spacingDeg));
    const panelsHigh = Math.floor(northSouth / (panelHeightDeg + spacingDeg));
    
    // Starting position (top-left corner with margin)
    const marginLat = northSouth * 0.05;
    const marginLng = eastWest * 0.05;
    const startLat = bounds.getNorth() - marginLat;
    const startLng = bounds.getWest() + marginLng;
    
    let panelsPlaced = 0;
    const maxPanels = Math.min(panelCount, panelsWide * panelsHigh);
    
    // Place panels in a grid from top-left
    for (let row = 0; row < panelsHigh && panelsPlaced < maxPanels; row++) {
        for (let col = 0; col < panelsWide && panelsPlaced < maxPanels; col++) {
            const panelCenterLat = startLat - (row * (panelHeightDeg + spacingDeg)) - (panelHeightDeg / 2);
            const panelCenterLng = startLng + (col * (panelWidthDeg + spacingDeg)) + (panelWidthDeg / 2);
            
            // Check if panel center is within the drawn polygon
            const panelCenter = L.latLng(panelCenterLat, panelCenterLng);
            
            // Create a temporary polygon to check if point is inside
            const tempPolygon = L.polygon(polygonCoords);
            const isInside = tempPolygon.getBounds().contains(panelCenter);
            
            if (isInside) {
                // Create panel rectangle with accurate dimensions
                const panelBounds = [
                    [panelCenterLat - panelHeightDeg/2, panelCenterLng - panelWidthDeg/2],
                    [panelCenterLat + panelHeightDeg/2, panelCenterLng + panelWidthDeg/2]
                ];
                
                L.rectangle(panelBounds, {
                    color: '#3b82f6',
                    weight: 1,
                    fillColor: '#1e40af',
                    fillOpacity: 0.7
                }).addTo(state.previewMap);
                
                panelsPlaced++;
            }
        }
    }
}

function togglePreview() {
    const previewSection = document.querySelector('.panel-preview-section');
    const previewMap = document.getElementById('previewMap');
    
    if (state.previewVisible) {
        previewMap.style.display = 'none';
        state.previewVisible = false;
    } else {
        previewMap.style.display = 'block';
        state.previewVisible = true;
        // Refresh map to ensure tiles load
        setTimeout(() => {
            if (state.previewMap) {
                state.previewMap.invalidateSize();
            }
        }, 100);
    }
}

// ==========================================
// UI UTILITIES
// ==========================================

function showLoading(show) {
    const overlay = document.getElementById('loadingOverlay');
    if (show) {
        overlay.classList.add('active');
    } else {
        overlay.classList.remove('active');
    }
}



// Add notification animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ==========================================
// CALCULATION FUNCTIONS
// ==========================================

function calculateShapeArea(layer) {
    try {
        if (layer.getRadius) {
            // Circle
            const radius = layer.getRadius();
            return Math.PI * radius * radius;
        } else if (layer.getLatLngs) {
            // Polygon or rectangle
            const latlngs = layer.getLatLngs()[0] || layer.getLatLngs();
            return L.GeometryUtil.geodesicArea(latlngs);
        } else if (layer.getBounds) {
            // Rectangle fallback
            const bounds = layer.getBounds();
            const ne = bounds.getNorthEast();
            const sw = bounds.getSouthWest();
            const nw = L.latLng(ne.lat, sw.lng);
            const se = L.latLng(sw.lat, ne.lng);
            const coords = [nw, ne, se, sw];
            return L.GeometryUtil.geodesicArea(coords);
        }
        return 0;
    } catch (error) {
        console.error('Error calculating area:', error);
        return 0;
    }
}

function updateRoofInfo() {
    const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
    const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
    
    // Update all roof area displays
    const roofAreaElements = ['roofAreaDisplay', 'roofAreaDisplay2'];
    roofAreaElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = `${state.roofArea.toFixed(0)} m²`;
        }
    });
    
    // Update all panel count displays
    const panelCountElements = ['panelCountDisplay', 'panelCountDisplay2'];
    panelCountElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = panelCount;
        }
    });
    
    // Update system size
    const panelWattage = parseInt(document.getElementById('panelSize')?.value || 450);
    const systemSize = (panelCount * panelWattage / 1000).toFixed(1);
    const systemSizeElement = document.getElementById('systemSizeDisplay');
    if (systemSizeElement) {
        systemSizeElement.textContent = `${systemSize} kW`;
    }
    
    // Show/hide info boxes
    const roofInfoBox = document.getElementById('roofInfoBox');
    if (roofInfoBox) {
        roofInfoBox.style.display = state.roofArea > 0 ? 'block' : 'none';
    }
}

function updateRoofDisplay() {
    if (state.roofArea > 0) {
        updateRoofInfo();
    }
}

function initializeDrawingTool() {
    // Just show the controls - the actual drawing is handled by the draw control events
    showDrawingControls();
    console.log('Drawing tool initialized');
}

// ==========================================
// SOLAR SYSTEM CALCULATIONS
// ==========================================

function calculateSystem() {
    try {
        if (state.roofArea <= 0) {
            showNotification('Please draw your roof area first.', 'error');
            return;
        }

        showLoading(true);

        // Get configuration values
        const panelWattage = parseInt(document.getElementById('panelSize')?.value || 450);
        const electricityRate = parseFloat(document.getElementById('electricityRate')?.value || 28) / 100; // Convert p to £
        const averageBill = parseFloat(document.getElementById('averageBill')?.value || 150);
        const roofOrientation = parseFloat(document.getElementById('roofOrientation')?.value || 1.0);
        const roofTilt = parseFloat(document.getElementById('roofTilt')?.value || 1.0);
        const batteryCapacity = parseInt(document.getElementById('batteryStorage')?.value || 0);

        // Calculate system specifications
        const usableArea = state.roofArea * CONFIG.COVERAGE_FACTOR;
        const panelCount = Math.floor(usableArea / CONFIG.PANEL_DIMENSIONS.area);
        const systemSize = (panelCount * panelWattage) / 1000; // kW

        // Calculate annual generation (kWh)
        const annualGeneration = systemSize * CONFIG.PEAK_SUN_HOURS * 365 * CONFIG.SYSTEM_EFFICIENCY * roofOrientation * roofTilt;

        // Calculate costs
        const systemCost = systemSize * 1000 * CONFIG.SYSTEM_COST_PER_WATT; // £1.06 per watt
        const batteryCost = CONFIG.BATTERY_COSTS[batteryCapacity] || 0;
        const totalCost = systemCost + batteryCost;

        // Calculate current consumption from bill
        const annualConsumption = (averageBill * 12) / electricityRate;

        // Calculate self-consumption and export
        let selfConsumption, exportAmount;
        if (batteryCapacity > 0) {
            // With battery - assume 70% self-consumption due to storage
            selfConsumption = Math.min(annualGeneration * 0.7, annualConsumption);
            exportAmount = annualGeneration - selfConsumption;
        } else {
            // Without battery - assume 40% self-consumption (typical UK)
            selfConsumption = Math.min(annualGeneration * 0.4, annualConsumption);
            exportAmount = annualGeneration - selfConsumption;
        }

        // Calculate savings
        const exportRate = 0.15; // £0.15 per kWh export rate (SEG)
        const billReduction = selfConsumption * electricityRate;
        const exportIncome = exportAmount * exportRate;
        const annualSavings = billReduction + exportIncome;

        // Calculate payback period
        const paybackPeriod = totalCost / annualSavings;

        // Calculate 20-year savings with 5% annual electricity price increase
        let totalSavings = 0;
        let currentRate = electricityRate;
        for (let year = 1; year <= 20; year++) {
            currentRate *= (1 + CONFIG.ELECTRICITY_INCREASE);
            const yearlyBillReduction = selfConsumption * currentRate;
            const yearlyExportIncome = exportAmount * exportRate;
            totalSavings += yearlyBillReduction + yearlyExportIncome;
        }
        const total20YearSavings = totalSavings - totalCost;

        // Calculate CO2 savings
        const annualCO2Savings = annualGeneration * CONFIG.CO2_PER_KWH;

        // Store calculations
        state.calculations = {
            panelCount,
            systemSize,
            annualGeneration,
            totalCost,
            systemCost,
            batteryCost,
            batteryCapacity,
            annualSavings,
            paybackPeriod,
            total20YearSavings,
            annualCO2Savings,
            selfConsumption,
            exportAmount,
            electricityRate
        };

        // Update results display
        updateResultsDisplay();
        
        // Navigate to results
        navigateToStep(3);
        
        showLoading(false);
        
        console.log('Calculations completed:', state.calculations);
        
    } catch (error) {
        console.error('Calculation error:', error);
        showNotification('Error calculating system. Please check your inputs and try again.', 'error');
        showLoading(false);
    }
}

function updateResultsDisplay() {
    if (!state.calculations) return;

    const calc = state.calculations;

    // Update result cards
    updateResultElement('resultSystemSize', `${calc.systemSize.toFixed(1)} kW`);
    updateResultElement('resultPanelCount', calc.panelCount);
    updateResultElement('resultCost', `£${calc.totalCost.toLocaleString()}`);
    updateResultElement('resultGeneration', `${calc.annualGeneration.toFixed(0)} kWh/year`);
    updateResultElement('resultSavings', `£${calc.annualSavings.toFixed(0)}/year`);
    updateResultElement('resultPayback', `${calc.paybackPeriod.toFixed(1)} years`);
    updateResultElement('result25YearSavings', `£${calc.total20YearSavings.toLocaleString()}`);
    updateResultElement('resultCO2', `${calc.annualCO2Savings.toFixed(1)} tonnes`);

    // Update battery info if applicable
    const batteryInfo = document.getElementById('resultBatteryInfo');
    if (batteryInfo) {
        if (calc.batteryCapacity > 0) {
            batteryInfo.textContent = `Including ${calc.batteryCapacity}kWh battery`;
            batteryInfo.style.display = 'block';
        } else {
            batteryInfo.style.display = 'none';
        }
    }
}

function updateResultElement(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value;
    }
}

// ==========================================
// FORM SUBMISSION
// ==========================================

async function submitLeadForm(event) {
    event.preventDefault();
    
    try {
        showLoading(true);
        
        const formData = new FormData(event.target);
        const data = Object.fromEntries(formData.entries());
        
        // Add calculation data
        data.roofArea = state.roofArea;
        data.calculations = JSON.stringify(state.calculations);
        data.currentAddress = state.currentAddress;
        data.timestamp = new Date().toISOString();
        
        // Validate required fields
        const requiredFields = ['firstName', 'lastName', 'email', 'phone', 'propertyAddress'];
        const missingFields = requiredFields.filter(field => !data[field] || data[field].trim() === '');
        
        if (missingFields.length > 0) {
            showNotification(`Please fill in: ${missingFields.join(', ')}`, 'error');
            showLoading(false);
            return;
        }
        
        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(data.email)) {
            showNotification('Please enter a valid email address', 'error');
            showLoading(false);
            return;
        }
        
        // Phone validation (basic UK format)
        const phoneRegex = /^(\+44|0)[0-9\s\-]{8,}$/;
        if (!phoneRegex.test(data.phone.replace(/\s/g, ''))) {
            showNotification('Please enter a valid UK phone number', 'error');
            showLoading(false);
            return;
        }
        
        // Terms agreement check
        if (!data.agreeTerms) {
            showNotification('Please agree to the terms and conditions', 'error');
            showLoading(false);
            return;
        }
        
        console.log('Form data prepared:', data);
        
        // For demo purposes, we'll simulate a successful submission
        // In production, replace this with actual API call to your backend
        await simulateSubmission(data);
        
        // Show success message
        document.getElementById('confirmEmail').textContent = data.email;
        navigateToStep('success');
        
        showLoading(false);
        
        // Update property address field for display
        const propertyAddressField = document.getElementById('propertyAddress');
        if (propertyAddressField && state.currentAddress) {
            propertyAddressField.value = state.currentAddress;
        }
        
    } catch (error) {
        console.error('Form submission error:', error);
        showNotification('There was an error submitting your information. Please try again.', 'error');
        showLoading(false);
    }
}

async function simulateSubmission(data) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Log the submission (in production, send to your backend)
    console.log('Lead submitted:', {
        contact: {
            name: `${data.firstName} ${data.lastName}`,
            email: data.email,
            phone: data.phone,
            address: data.propertyAddress
        },
        system: state.calculations,
        roofArea: state.roofArea,
        comments: data.comments
    });
    
    return { success: true };
}

// ==========================================
// FINAL NAVIGATION UPDATES
// ==========================================

// Update the navigateToStep function to handle success step
const originalNavigateToStep = window.navigateToStep;
window.navigateToStep = function(stepNumber) {
    if (stepNumber === 'success') {
        // Hide all steps and sticky navs
        document.querySelectorAll('.calculator-step').forEach(step => {
            step.classList.remove('active');
        });
        
        hideAllStickyNavs();
        
        // Show success step
        const successStep = document.getElementById('stepSuccess');
        if (successStep) {
            successStep.style.display = 'block';
        }
        
        // Update progress to 100%
        updateProgressBar(100);
        updateStepIndicator(4);
        
        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        return;
    }
    
    // Call original function
    originalNavigateToStep(stepNumber);
};

// ==========================================
// INITIALIZATION CHECK
// ==========================================

// Ensure critical elements exist
function validateRequiredElements() {
    const requiredElements = [
        'map', 'addressSearch', 'searchBtn', 
        'progressBar', 'stepIndicator'
    ];
    
    const missing = requiredElements.filter(id => !document.getElementById(id));
    
    if (missing.length > 0) {
        console.error('Missing required elements:', missing);
        return false;
    }
    
    return true;
}

// Add to initialization
document.addEventListener('DOMContentLoaded', () => {
    if (!validateRequiredElements()) {
        showUserMessage('Page not loaded correctly. Please refresh.', 'error');
        return;
    }
    
    // Initialize the app
    console.log('All required elements found, initializing...');
});

function setupMobileProgressBar() {
    // Initialize mobile progress bar state
    state.mobileProgressActive = false;
    
    // Set up initial mobile progress
    updateMobileProgress(1, false);
}

function updateMobileProgress(step, show = true) {
    const mobileProgress = document.getElementById('mobileProgress');
    const mobileProgressFill = document.getElementById('mobileProgressFill');
    const mobileProgressLabel = document.getElementById('mobileProgressLabel');
    const mobileProgressDesc = document.getElementById('mobileProgressDesc');
    
    if (!mobileProgress || !mobileProgressFill || !mobileProgressLabel || !mobileProgressDesc) {
        return;
    }
    
    // Only show on mobile and after step 1
    const isMobile = window.innerWidth <= 768;
    const shouldShow = isMobile && step >= 2 && show; // Changed > 1 to >= 2 for clarity
    
    if (shouldShow) {
        if (!state.mobileProgressActive) {
            // Show mobile progress and hide regular progress
            document.body.classList.add('mobile-progress-active');
            mobileProgress.classList.add('show');
            mobileProgress.style.display = 'block';
            state.mobileProgressActive = true;
        }
        
        // Update progress bar
        const progressWidth = ((step - 1) / 3) * 100; // Calculate based on steps 1-4
        mobileProgressFill.style.width = progressWidth + '%';
        
        // Update labels
        mobileProgressLabel.textContent = `Step ${step} of 4`;
        
        const stepDescriptions = {
            2: 'Configure System',
            3: 'View Results', 
            4: 'Get Your Quote'
        };
        
        mobileProgressDesc.textContent = stepDescriptions[step] || '';
        
    } else if (state.mobileProgressActive) {
        // Hide mobile progress and show regular progress
        document.body.classList.remove('mobile-progress-active');
        mobileProgress.classList.remove('show');
        setTimeout(() => {
            if (!mobileProgress.classList.contains('show')) {
                mobileProgress.style.display = 'none';
            }
        }, 300);
        state.mobileProgressActive = false;
    }
}

function hideMobileProgress() {
    const mobileProgress = document.getElementById('mobileProgress');
    if (mobileProgress) {
        document.body.classList.remove('mobile-progress-active');
        mobileProgress.classList.remove('show');
        setTimeout(() => {
            mobileProgress.style.display = 'none';
        }, 300);
        state.mobileProgressActive = false;
    }
}

function manageMobilePopups(isMobile) {
    if (!state.map) return;
    
    // Find all popups on the map
    state.map.eachLayer((layer) => {
        if (layer.getPopup && layer.getPopup()) {
            const popup = layer.getPopup();
            if (isMobile) {
                // Close any open popups on mobile
                layer.closePopup();
            } else {
                // On desktop, popups can be opened if desired
                // (they won't auto-open but can be clicked)
            }
        }
    });
}

function forceShowMobileProgress(step) {
    if (window.innerWidth > 768) return; // Only on mobile
    
    const mobileProgress = document.getElementById('mobileProgress');
    if (!mobileProgress) return;
    
    // Force show the mobile progress bar
    document.body.classList.add('mobile-progress-active');
    mobileProgress.classList.add('show');
    mobileProgress.style.display = 'block';
    state.mobileProgressActive = true;
    
    // Update the progress content
    const mobileProgressFill = document.getElementById('mobileProgressFill');
    const mobileProgressLabel = document.getElementById('mobileProgressLabel');
    const mobileProgressDesc = document.getElementById('mobileProgressDesc');
    
    if (mobileProgressFill && mobileProgressLabel && mobileProgressDesc) {
        const progressWidth = ((step - 1) / 3) * 100;
        mobileProgressFill.style.width = progressWidth + '%';
        mobileProgressLabel.textContent = `Step ${step} of 4`;
        
        const stepDescriptions = {
            2: 'Configure System',
            3: 'View Results',
            4: 'Get Your Quote'
        };
        mobileProgressDesc.textContent = stepDescriptions[step] || '';
    }
}

// ...existing code...