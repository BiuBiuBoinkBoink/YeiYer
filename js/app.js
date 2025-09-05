// Main App Logic
let currentWorkout = null;
let setCounter = 1;
let currentCardioWorkout = null;
let userProfile = null;

// PWA Installation
let deferredPrompt;
const installButton = document.getElementById('install-button');
const installPrompt = document.getElementById('install-prompt');
const dismissButton = document.getElementById('dismiss-install');

// Service Worker Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
            .then((registration) => {
                console.log('SW registered: ', registration);
                updateConnectionStatus();
            })
            .catch((registrationError) => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// PWA Install Prompt
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    showInstallPrompt();
});

function showInstallPrompt() {
    if (localStorage.getItem('install-dismissed') !== 'true') {
        installPrompt.style.display = 'block';
    }
}

installButton.addEventListener('click', () => {
    installPrompt.style.display = 'none';
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            console.log(choiceResult.outcome);
            deferredPrompt = null;
        });
    }
});

dismissButton.addEventListener('click', () => {
    installPrompt.style.display = 'none';
    localStorage.setItem('install-dismissed', 'true');
});

// Connection Status
function updateConnectionStatus() {
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');

    if (navigator.onLine) {
        statusDot.className = 'status-dot online';
        statusText.textContent = 'Online';
    } else {
        statusDot.className = 'status-dot offline';
        statusText.textContent = 'Offline Ready';
    }
}

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    loadSampleData();
    updateWorkoutHistory();
    updateConnectionStatus();
    initializeCalendar();
    initializeProfile();
});

// Navigation
function showSection(sectionName) {
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => section.classList.remove('active'));

    const buttons = document.querySelectorAll('.nav-btn');
    buttons.forEach(btn => btn.classList.remove('active'));

    document.getElementById(sectionName).classList.add('active');
    document.querySelector(`.nav-btn.${sectionName}`).classList.add('active');

    // Update history when viewing history section
    if (sectionName === 'history') {
        updateWorkoutHistory();
        updateCalendar();
    }
}

// Sample Data Loading
function loadSampleData() {
    if (workoutStorage.getAllWorkouts().length === 0) {
        const sampleWorkouts = [
            {
                type: 'strength',
                date: new Date(Date.now() - 86400000).toLocaleDateString(),
                duration: '45:30',
                workoutType: 'Leg Day',
                exercises: [
                    {
                        name: 'Squats',
                        sets: [
                            { weight: 135, reps: 10 },
                            { weight: 155, reps: 8 },
                            { weight: 185, reps: 6 }
                        ]
                    },
                    {
                        name: 'Deadlift',
                        sets: [
                            { weight: 225, reps: 5 },
                            { weight: 245, reps: 3 }
                        ]
                    }
                ]
            },
            {
                type: 'cardio',
                date: new Date(Date.now() - 172800000).toLocaleDateString(),
                duration: '25:00',
                workoutType: 'Rope Jumping',
                notes: 'High intensity session'
            }
        ];

        sampleWorkouts.forEach(workout => workoutStorage.addWorkout(workout));
    }
}

// ==================== CARDIO FUNCTIONS ====================

function startCardioWorkout(workoutType) {
    // Get preset duration for this cardio type
    const presetDurations = {
        'rope-jumping': 135, // 2:15 in seconds
        'shadow-boxing': 180, // 3:00 in seconds
        'running': 300, // 5:00 in seconds
        'hiit': 240 // 4:00 in seconds
    };

    currentCardioWorkout = {
        type: 'cardio',
        workoutType: workoutType,
        startTime: Date.now(),
        targetDuration: presetDurations[workoutType] || 300,
        presetSession: true
    };

    // Update visual selection
    updateCardioCardSelection(workoutType);

    // Set up preset session UI
    setupPresetCardioSession(workoutType, presetDurations[workoutType]);

    document.getElementById('current-cardio-workout').style.display = 'block';
    document.getElementById('cardio-type').value = workoutType.charAt(0).toUpperCase() + workoutType.slice(1).replace('-', ' ');

    // Reset timer but don't start automatically
    cardioTimer.reset();

    const minutes = Math.floor(presetDurations[workoutType] / 60);
    const seconds = presetDurations[workoutType] % 60;
    const durationText = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    showNotification(`Selected ${workoutType.replace('-', ' ')} session! Target: ${durationText}. Press Start when ready.`, 'success');
}

function updateCardioCardSelection(selectedType) {
    // Remove selected class from all cardio cards
    const cardioSection = document.getElementById('cardio');
    const allCards = cardioSection.querySelectorAll('.workout-card');
    allCards.forEach(card => card.classList.remove('selected'));
    
    // Add selected class to the clicked card
    allCards.forEach(card => {
        const onclick = card.getAttribute('onclick');
        if (onclick && onclick.includes(`'${selectedType}'`)) {
            card.classList.add('selected');
        }
    });
}

function setupPresetCardioSession(workoutType, targetSeconds) {
    // Create session info display
    const currentCardioDiv = document.getElementById('current-cardio-workout');
    
    // Remove existing session info if any
    const existingInfo = currentCardioDiv.querySelector('.preset-session-info');
    if (existingInfo) {
        existingInfo.remove();
    }
    
    // Add session info
    const minutes = Math.floor(targetSeconds / 60);
    const seconds = targetSeconds % 60;
    const targetTime = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    const sessionInfo = document.createElement('div');
    sessionInfo.className = 'preset-session-info';
    sessionInfo.innerHTML = `
        <div style="background: var(--surface-color); padding: 16px; border-radius: 12px; margin-bottom: 16px; text-align: center;">
            <strong>🎯 Target Session: ${targetTime}</strong>
            <div id="session-progress" style="margin-top: 8px; font-size: 0.9rem; color: var(--text-secondary);">
                Press Start when ready!
            </div>
            <div style="width: 100%; background: var(--border-color); height: 4px; border-radius: 2px; margin-top: 8px;">
                <div id="progress-bar" style="width: 0%; background: var(--tesla-blue); height: 100%; border-radius: 2px; transition: width 1s ease;"></div>
            </div>
        </div>
    `;
    
    currentCardioDiv.insertBefore(sessionInfo, currentCardioDiv.firstChild);
    
    // Start progress tracking
    startSessionTracking(targetSeconds);
}

function startSessionTracking(targetSeconds) {
    // Clear any existing tracking
    if (window.sessionTrackingInterval) {
        clearInterval(window.sessionTrackingInterval);
    }
    
    // Reset notification flag
    window.targetReachedNotified = false;
    
    window.sessionTrackingInterval = setInterval(() => {
        if (!currentCardioWorkout || !cardioTimer.running) return;
        
        const elapsed = cardioTimer.getSeconds();
        const progress = Math.min((elapsed / targetSeconds) * 100, 100);
        const remaining = Math.max(targetSeconds - elapsed, 0);
        
        const progressBar = document.getElementById('progress-bar');
        const sessionProgress = document.getElementById('session-progress');
        
        if (progressBar) {
            progressBar.style.width = progress + '%';
        }
        
        if (sessionProgress) {
            if (remaining > 0) {
                const remMin = Math.floor(remaining / 60);
                const remSec = remaining % 60;
                sessionProgress.textContent = `${remMin}:${remSec.toString().padStart(2, '0')} remaining`;
            } else {
                sessionProgress.textContent = '🎉 Target completed! Great job!';
                sessionProgress.style.color = 'var(--tesla-blue)';
                sessionProgress.style.fontWeight = '600';
                
                // Auto-notification and reset when target is reached (only trigger once)
                if (Math.floor(elapsed) === targetSeconds && !window.targetReachedNotified) {
                    window.targetReachedNotified = true;
                    showNotification('🎉 Target completed! Timer reset. Great job!', 'success');
                    playTargetCompleteNotification();
                    
                    // Auto-reset timer after target is reached
                    setTimeout(() => {
                        if (currentCardioWorkout && cardioTimer.running) {
                            cardioTimer.reset();
                            // Reset notification flag so it can trigger again for next round
                            window.targetReachedNotified = false;
                            
                            // Update progress display to show reset
                            const sessionProgress = document.getElementById('session-progress');
                            const progressBar = document.getElementById('progress-bar');
                            if (sessionProgress) {
                                sessionProgress.textContent = 'Timer reset! Press Start to continue or Save to finish.';
                                sessionProgress.style.color = 'var(--tesla-blue)';
                                sessionProgress.style.fontWeight = '600';
                            }
                            if (progressBar) {
                                progressBar.style.width = '0%';
                            }
                        }
                    }, 1500); // Wait 1.5 seconds before reset to show completion state
                }
            }
        }
    }, 1000);
}

function switchTimerMode(type) {
    if (type === 'cardio') {
        const mode = document.querySelector('input[name="timer-mode"]:checked').value;
        const countdownSetup = document.getElementById('countdown-setup');
        
        if (mode === 'countdown') {
            countdownSetup.style.display = 'block';
        } else {
            countdownSetup.style.display = 'none';
            cardioTimer.setCountUp();
        }
    }
}

function setCountdownTimer() {
    const minutes = parseInt(document.getElementById('countdown-minutes').value) || 0;
    const seconds = parseInt(document.getElementById('countdown-seconds').value) || 0;
    
    if (minutes === 0 && seconds === 0) {
        showNotification('Please set a time greater than 0', 'error');
        return;
    }
    
    cardioTimer.setCountdown(minutes, seconds);
    showNotification(`Countdown timer set for ${minutes}:${seconds.toString().padStart(2, '0')}`, 'success');
}

function startTimer(type) {
    if (type === 'cardio') {
        cardioTimer.start();
    }
}

function pauseTimer(type) {
    if (type === 'cardio') {
        cardioTimer.pause();
    }
}

function resetTimer(type) {
    if (type === 'cardio') {
        cardioTimer.reset();
        document.getElementById('current-cardio-workout').style.display = 'none';
        currentCardioWorkout = null;
        clearCardioSelection();
        
        // Clear session tracking
        if (window.sessionTrackingInterval) {
            clearInterval(window.sessionTrackingInterval);
        }
        
        // Reset notification flag
        window.targetReachedNotified = false;
    }
}

function clearCardioSelection() {
    // Remove selected class from all cardio cards
    const cardioSection = document.getElementById('cardio');
    const allCards = cardioSection.querySelectorAll('.workout-card');
    allCards.forEach(card => card.classList.remove('selected'));
}

function saveCardioWorkout() {
    if (!currentCardioWorkout) {
        showNotification('No active cardio workout to save', 'error');
        return;
    }

    const workoutType = document.getElementById('cardio-type').value;
    const notes = document.getElementById('cardio-notes').value;

    if (!workoutType.trim()) {
        showNotification('Please enter a workout type', 'error');
        return;
    }

    const workout = {
        type: 'cardio',
        date: new Date().toLocaleDateString(),
        duration: cardioTimer.getFormattedTime(),
        workoutType: workoutType.trim(),
        notes: notes.trim(),
        totalSeconds: cardioTimer.getSeconds(),
        targetDuration: currentCardioWorkout.targetDuration,
        presetSession: currentCardioWorkout.presetSession
    };

    workoutStorage.addWorkout(workout);

    // Clear session tracking
    if (window.sessionTrackingInterval) {
        clearInterval(window.sessionTrackingInterval);
    }
    
    // Reset notification flag
    window.targetReachedNotified = false;

    // Reset everything
    cardioTimer.reset();
    document.getElementById('current-cardio-workout').style.display = 'none';
    document.getElementById('cardio-type').value = '';
    document.getElementById('cardio-notes').value = '';
    currentCardioWorkout = null;
    clearCardioSelection();

    // Show success message with target info
    let successMessage = `Cardio workout saved! Duration: ${workout.duration}`;
    if (workout.presetSession && workout.targetDuration) {
        const targetMins = Math.floor(workout.targetDuration / 60);
        const targetSecs = workout.targetDuration % 60;
        const targetTime = `${targetMins}:${targetSecs.toString().padStart(2, '0')}`;
        const completionRate = Math.round((workout.totalSeconds / workout.targetDuration) * 100);
        successMessage += ` (${completionRate}% of ${targetTime} target)`;
    }
    
    showNotification(successMessage, 'success');
}

// ==================== STRENGTH TRAINING FUNCTIONS ====================

function selectMuscleGroup(group) {
    // Start a new workout if none exists
    if (!currentWorkout) {
        startNewWorkout();
    }
    
    // Set the workout type
    currentWorkout.workoutType = getWorkoutTypeName(group);
    currentWorkout.selectedMuscleGroup = group;
    
    // Update visual selection
    updateWorkoutCardSelection(group);
    
    // Update the display
    updateCurrentWorkoutDisplay();
    
    // Show relevant exercises in the dropdown
    filterExercisesByGroup(group);
    
    // Scroll to the exercise form
    document.getElementById('exercise-form').scrollIntoView({ behavior: 'smooth' });
    
    showNotification(`Started ${currentWorkout.workoutType} workout! Add exercises below.`, 'success');
}

function updateWorkoutCardSelection(selectedGroup) {
    // Remove selected class from all cards
    const allCards = document.querySelectorAll('.workout-card');
    allCards.forEach(card => card.classList.remove('selected'));
    
    // Add selected class to the clicked card
    const groupMapping = {
        'legs': 'onclick="selectMuscleGroup(\'legs\')"',
        'push': 'onclick="selectMuscleGroup(\'push\')"',
        'pull': 'onclick="selectMuscleGroup(\'pull\')"',
        'core': 'onclick="selectMuscleGroup(\'core\')"'
    };
    
    // Find and highlight the selected card
    allCards.forEach(card => {
        const onclick = card.getAttribute('onclick');
        if (onclick && onclick.includes(`'${selectedGroup}'`)) {
            card.classList.add('selected');
        }
    });
}

function getWorkoutTypeName(group) {
    const workoutTypes = {
        'legs': 'Leg Day',
        'push': 'Push Day', 
        'pull': 'Pull Day',
        'core': 'Core'
    };
    return workoutTypes[group] || 'Mixed';
}

function filterExercisesByGroup(group) {
    const exerciseSelect = document.getElementById('exercise');
    const allOptions = exerciseSelect.querySelectorAll('option');
    const optgroups = exerciseSelect.querySelectorAll('optgroup');
    
    // Reset all options to be visible first
    allOptions.forEach(option => option.style.display = 'block');
    optgroups.forEach(optgroup => optgroup.style.display = 'block');
    
    if (group === 'legs') {
        // Show only leg exercises
        optgroups.forEach(optgroup => {
            if (!optgroup.label.includes('Legs')) {
                optgroup.style.display = 'none';
            }
        });
    } else if (group === 'push') {
        // Show only push exercises
        optgroups.forEach(optgroup => {
            if (!optgroup.label.includes('Push')) {
                optgroup.style.display = 'none';
            }
        });
    } else if (group === 'pull') {
        // Show only pull exercises
        optgroups.forEach(optgroup => {
            if (!optgroup.label.includes('Pull')) {
                optgroup.style.display = 'none';
            }
        });
    } else if (group === 'core') {
        // Show only core exercises
        optgroups.forEach(optgroup => {
            if (!optgroup.label.includes('Core')) {
                optgroup.style.display = 'none';
            }
        });
    }
    
    // Reset selection
    exerciseSelect.value = '';
}

function startNewWorkout() {
    if (currentWorkout) {
        if (!confirm('You have an active workout. Start a new one?')) {
            return;
        }
        workoutTimer.reset();
    }

    currentWorkout = {
        type: 'strength',
        date: new Date().toLocaleDateString(),
        startTime: Date.now(),
        exercises: []
    };

    document.getElementById('current-workout').style.display = 'block';
    document.getElementById('workout-date').textContent = currentWorkout.date;
    document.getElementById('exercise-count').textContent = '0';

    workoutTimer.reset();
    // Don't auto-start timer - let user control it manually

    updateCurrentWorkoutDisplay();
    showNotification('New workout session ready! Use timer controls to start when ready.', 'success');
}

function addSet() {
    setCounter++;
    const setsList = document.getElementById('sets-list');
    const newSet = document.createElement('div');
    newSet.className = 'set-entry';
    newSet.innerHTML = `
        <span class="set-number">Set ${setCounter}:</span>
        <div class="weight-input-group">
            <input type="number" placeholder="Weight" id="weight-${setCounter}">
            <span class="weight-unit">kg</span>
        </div>
        <input type="number" placeholder="Reps" id="reps-${setCounter}">
    `;
    setsList.appendChild(newSet);
}

function removeSet() {
    if (setCounter > 1) {
        const setsList = document.getElementById('sets-list');
        const lastSet = setsList.lastElementChild;
        if (lastSet) {
            setsList.removeChild(lastSet);
            setCounter--;
        }
    }
}

function addExerciseToWorkout() {
    const exerciseSelect = document.getElementById('exercise');
    const exerciseName = exerciseSelect.value;

    if (!exerciseName) {
        showNotification('Please select an exercise', 'error');
        return;
    }

    if (!currentWorkout) {
        showNotification('Please start a new workout first', 'error');
        return;
    }

    // Collect all sets
    const sets = [];
    for (let i = 1; i <= setCounter; i++) {
        const weightInput = document.getElementById(`weight-${i}`);
        const repsInput = document.getElementById(`reps-${i}`);

        if (weightInput && repsInput && weightInput.value && repsInput.value) {
            sets.push({
                weight: parseFloat(weightInput.value),
                reps: parseInt(repsInput.value)
            });
        }
    }

    if (sets.length === 0) {
        showNotification('Please add at least one set with weight and reps', 'error');
        return;
    }

    const exercise = {
        name: exerciseSelect.options[exerciseSelect.selectedIndex].text,
        value: exerciseName,
        sets: sets,
        timestamp: Date.now()
    };

    currentWorkout.exercises.push(exercise);

    // Reset form
    exerciseSelect.value = '';
    resetSetsForm();

    // Update display
    updateCurrentWorkoutDisplay();

    showNotification(`Added ${exercise.name} with ${sets.length} sets`, 'success');
}

function resetSetsForm() {
    const setsList = document.getElementById('sets-list');
    setsList.innerHTML = `
        <div class="set-entry">
            <span class="set-number">Set 1:</span>
            <div class="weight-input-group">
                <input type="number" placeholder="Weight" id="weight-1">
                <span class="weight-unit">kg</span>
            </div>
            <input type="number" placeholder="Reps" id="reps-1">
        </div>
    `;
    setCounter = 1;
}

// Workout timer control functions
function startWorkoutTimer() {
    if (currentWorkout) {
        workoutTimer.start();
        showNotification('Workout timer started!', 'success');
    }
}

function pauseWorkoutTimer() {
    if (currentWorkout) {
        workoutTimer.pause();
        showNotification('Workout timer paused', 'info');
    }
}

function resetWorkoutTimer() {
    if (currentWorkout && confirm('Reset workout timer? This will not affect your exercises.')) {
        workoutTimer.reset();
        showNotification('Workout timer reset', 'info');
    }
}

function updateCurrentWorkoutDisplay() {
    if (!currentWorkout) return;

    document.getElementById('exercise-count').textContent = currentWorkout.exercises.length;

    const exercisesContainer = document.getElementById('current-exercises');
    exercisesContainer.innerHTML = '';

    currentWorkout.exercises.forEach((exercise, index) => {
        const exerciseDiv = document.createElement('div');
        exerciseDiv.className = 'exercise-session';
        exerciseDiv.innerHTML = `
            <div class="session-header">
                <strong>${exercise.name}</strong>
                <button class="delete-exercise-btn" onclick="removeExercise(${index})">Delete</button>
            </div>
            <div class="sets-summary">
                ${exercise.sets.map((set, setIndex) =>
            `<div>Set ${setIndex + 1}: ${set.weight}kg × ${set.reps} reps</div>`
        ).join('')}
            </div>
        `;
        exercisesContainer.appendChild(exerciseDiv);
    });
}

function removeExercise(index) {
    if (currentWorkout && confirm('Remove this exercise?')) {
        currentWorkout.exercises.splice(index, 1);
        updateCurrentWorkoutDisplay();
        showNotification('Exercise removed', 'info');
    }
}

function finishWorkout() {
    if (!currentWorkout || currentWorkout.exercises.length === 0) {
        showNotification('No exercises to save', 'error');
        return;
    }

    workoutTimer.pause();
    currentWorkout.duration = workoutTimer.getFormattedTime();
    currentWorkout.totalSeconds = workoutTimer.getSeconds();
    currentWorkout.endTime = Date.now();

    // Use the pre-selected workout type if available, otherwise determine from exercises
    if (!currentWorkout.workoutType) {
        const exerciseNames = currentWorkout.exercises.map(e => e.value);
        let workoutType = 'Mixed';

        if (exerciseNames.every(name => ['squats', 'deadlift', 'lunges', 'leg-press', 'calf-raises', 'romanian-deadlift', 'bulgarian-split-squat'].includes(name))) {
            workoutType = 'Leg Day';
        } else if (exerciseNames.every(name => ['bench-press', 'push-ups', 'overhead-press', 'dips', 'lateral-raises', 'tricep-extensions'].includes(name))) {
            workoutType = 'Push Day';
        } else if (exerciseNames.every(name => ['pull-ups', 'rows', 'lat-pulldowns', 'bicep-curls', 'face-pulls'].includes(name))) {
            workoutType = 'Pull Day';
        } else if (exerciseNames.every(name => ['planks', 'crunches', 'russian-twists', 'leg-raises'].includes(name))) {
            workoutType = 'Core';
        }

        currentWorkout.workoutType = workoutType;
    }

    workoutStorage.addWorkout(currentWorkout);

    // Reset everything
    document.getElementById('current-workout').style.display = 'none';
    workoutTimer.reset();
    const savedWorkoutType = currentWorkout.workoutType;
    const savedDuration = currentWorkout.duration;
    currentWorkout = null;
    resetSetsForm();
    clearWorkoutSelection();

    showNotification(`Workout saved! ${savedWorkoutType} - ${savedDuration}`, 'success');
}

function cancelWorkout() {
    if (confirm('Cancel current workout? All data will be lost.')) {
        document.getElementById('current-workout').style.display = 'none';
        workoutTimer.reset();
        currentWorkout = null;
        resetSetsForm();
        clearWorkoutSelection();
        showNotification('Workout cancelled', 'info');
    }
}

function clearWorkoutSelection() {
    // Remove selected class from all workout cards
    const allCards = document.querySelectorAll('.workout-card');
    allCards.forEach(card => card.classList.remove('selected'));
    
    // Reset exercise dropdown to show all options
    const exerciseSelect = document.getElementById('exercise');
    const optgroups = exerciseSelect.querySelectorAll('optgroup');
    optgroups.forEach(optgroup => optgroup.style.display = 'block');
}

// ==================== HISTORY FUNCTIONS ====================

// Calendar functionality
let currentCalendarDate = new Date();

function initializeCalendar() {
    updateCalendar();
}

function changeMonth(direction) {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + direction);
    updateCalendar();
}

function updateCalendar() {
    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();
    
    // Update month/year display
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('calendar-month-year').textContent = `${monthNames[month]} ${year}`;
    
    // Get workout dates
    const workouts = workoutStorage.getAllWorkouts();
    const workoutDates = new Set();
    
    workouts.forEach(workout => {
        if (workout.dateCreated) {
            const workoutDate = new Date(workout.dateCreated);
            workoutDates.add(workoutDate.toDateString());
        } else if (workout.date) {
            // Handle older format - try to parse the date string
            try {
                const workoutDate = new Date(workout.date);
                if (!isNaN(workoutDate.getTime())) {
                    workoutDates.add(workoutDate.toDateString());
                }
            } catch (e) {
                console.warn('Could not parse workout date:', workout.date);
            }
        }
    });
    
    // Generate calendar days
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const firstDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    
    const calendarDays = document.getElementById('calendar-days');
    calendarDays.innerHTML = '';
    
    // Add days from previous month
    const prevMonth = new Date(year, month - 1, 0);
    const daysFromPrevMonth = firstDayOfWeek;
    
    for (let i = daysFromPrevMonth; i > 0; i--) {
        const dayNum = prevMonth.getDate() - i + 1;
        const dayDate = new Date(year, month - 1, dayNum);
        const dayElement = createCalendarDay(dayNum, dayDate, workoutDates, true);
        calendarDays.appendChild(dayElement);
    }
    
    // Add days from current month
    for (let day = 1; day <= daysInMonth; day++) {
        const dayDate = new Date(year, month, day);
        const dayElement = createCalendarDay(day, dayDate, workoutDates, false);
        calendarDays.appendChild(dayElement);
    }
    
    // Add days from next month
    const totalCells = calendarDays.children.length;
    const cellsNeeded = Math.ceil(totalCells / 7) * 7;
    let nextMonthDay = 1;
    
    for (let i = totalCells; i < cellsNeeded; i++) {
        const dayDate = new Date(year, month + 1, nextMonthDay);
        const dayElement = createCalendarDay(nextMonthDay, dayDate, workoutDates, true);
        calendarDays.appendChild(dayElement);
        nextMonthDay++;
    }
}

function createCalendarDay(dayNum, dayDate, workoutDates, isOtherMonth) {
    const today = new Date();
    const dayElement = document.createElement('div');
    dayElement.className = 'calendar-day';
    
    if (isOtherMonth) {
        dayElement.classList.add('other-month');
    }
    
    // Check if it's today
    if (dayDate.toDateString() === today.toDateString()) {
        dayElement.classList.add('today');
    }
    
    // Check if there's a workout on this day
    if (workoutDates.has(dayDate.toDateString())) {
        dayElement.classList.add('has-workout');
    }
    
    // Add click handler to show workouts for that day
    dayElement.onclick = () => showWorkoutsForDate(dayDate);
    
    dayElement.innerHTML = `<span class="calendar-day-number">${dayNum}</span>`;
    
    return dayElement;
}

function showWorkoutsForDate(date) {
    const workouts = workoutStorage.getAllWorkouts();
    const dateString = date.toDateString();
    
    const dayWorkouts = workouts.filter(workout => {
        if (workout.dateCreated) {
            return new Date(workout.dateCreated).toDateString() === dateString;
        } else if (workout.date) {
            try {
                const workoutDate = new Date(workout.date);
                return !isNaN(workoutDate.getTime()) && workoutDate.toDateString() === dateString;
            } catch (e) {
                return false;
            }
        }
        return false;
    });
    
    if (dayWorkouts.length === 0) {
        showNotification(`No workouts on ${date.toLocaleDateString()}`, 'info');
        return;
    }
    
    const workoutSummary = dayWorkouts.map(w => {
        if (w.type === 'cardio') {
            return `🏃 ${w.workoutType} (${w.duration})`;
        } else {
            return `💪 ${w.workoutType || 'Strength'} (${w.duration}, ${w.exercises?.length || 0} exercises)`;
        }
    }).join('\n');
    
    showNotification(`${date.toLocaleDateString()}:\n${workoutSummary}`, 'info');
}

// Workout summary and statistics
function updateWorkoutSummary() {
    const workouts = workoutStorage.getAllWorkouts();
    
    // Calculate total workouts
    const totalWorkouts = workouts.length;
    document.getElementById('total-workouts').textContent = totalWorkouts.toLocaleString();
    
    // Calculate total time
    let totalMinutes = 0;
    workouts.forEach(workout => {
        if (workout.totalSeconds) {
            totalMinutes += Math.floor(workout.totalSeconds / 60);
        } else if (workout.duration) {
            const [mins, secs] = workout.duration.split(':').map(Number);
            totalMinutes += mins + (secs ? Math.floor(secs / 60) : 0);
        }
    });
    
    const totalHours = Math.floor(totalMinutes / 60);
    const remainingMinutes = totalMinutes % 60;
    document.getElementById('total-time').textContent = `${totalHours}h ${remainingMinutes}m`;
    
    // Calculate total calories burned (estimate)
    let totalCalories = 0;
    workouts.forEach(workout => {
        totalCalories += calculateWorkoutCalories(workout);
    });
    
    document.getElementById('total-calories').textContent = Math.round(totalCalories).toLocaleString();
    
    // Calculate this week's workouts
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    const thisWeekWorkouts = workouts.filter(workout => {
        const workoutDate = workout.dateCreated ? new Date(workout.dateCreated) : new Date(workout.date);
        return workoutDate >= oneWeekAgo;
    }).length;
    
    document.getElementById('this-week').textContent = thisWeekWorkouts.toString();
}

function startNewWorkoutCTA() {
    // Show cardio section first (most common starting point)
    showSection('cardio');
    
    // Smooth scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Show encouraging notification
    const encouragements = [
        "Let's crush this workout! 💪",
        "Time to get stronger! 🚀", 
        "Your body will thank you! 🔥",
        "Make it count! ⚡",
        "Beast mode activated! 💯"
    ];
    
    const randomEncouragement = encouragements[Math.floor(Math.random() * encouragements.length)];
    showNotification(randomEncouragement, 'success');
}

// Detailed workout view functions
function showWorkoutView(viewType) {
    const workouts = workoutStorage.getAllWorkouts();
    const detailedView = document.getElementById('detailed-workout-view');
    const viewTitle = document.getElementById('view-title');
    const detailedList = document.getElementById('detailed-workout-list');
    
    let filteredWorkouts = [...workouts];
    let title = '';
    
    switch(viewType) {
        case 'total':
            title = 'All Workouts';
            // Show all workouts (already filtered)
            break;
            
        case 'time':
            title = 'Workouts by Duration';
            // Sort by duration (longest first)
            filteredWorkouts.sort((a, b) => {
                const durationA = a.totalSeconds || 0;
                const durationB = b.totalSeconds || 0;
                return durationB - durationA;
            });
            break;
            
        case 'calories':
            title = 'Workouts by Calories Burned';
            // Sort by estimated calories (highest first)
            filteredWorkouts.sort((a, b) => {
                const caloriesA = calculateWorkoutCalories(a);
                const caloriesB = calculateWorkoutCalories(b);
                return caloriesB - caloriesA;
            });
            break;
            
        case 'week':
            title = 'This Week\'s Workouts';
            // Get current week (Monday to Sunday)
            const today = new Date();
            const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
            const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Handle Sunday as day 0
            
            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - mondayOffset);
            startOfWeek.setHours(0, 0, 0, 0);
            
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            endOfWeek.setHours(23, 59, 59, 999);
            
            filteredWorkouts = workouts.filter(workout => {
                const workoutDate = workout.dateCreated ? new Date(workout.dateCreated) : new Date(workout.date);
                return workoutDate >= startOfWeek && workoutDate <= endOfWeek;
            });
            break;
    }
    
    viewTitle.textContent = title;
    
    // Generate detailed workout items
    if (viewType === 'week') {
        detailedList.innerHTML = generateWeeklyView(filteredWorkouts);
    } else if (filteredWorkouts.length === 0) {
        detailedList.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">No workouts found for this view.</p>';
    } else {
        detailedList.innerHTML = filteredWorkouts.map(workout => generateDetailedWorkoutItem(workout, viewType)).join('');
    }
    
    // Show detailed view and hide others
    detailedView.style.display = 'block';
    document.querySelector('.calendar-container').style.display = 'none';
    document.querySelector('.history-controls').style.display = 'none';
    document.querySelector('.workout-history').style.display = 'none';
    
    // Scroll to detailed view
    detailedView.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeDetailedView() {
    const detailedView = document.getElementById('detailed-workout-view');
    
    // Hide detailed view and show others
    detailedView.style.display = 'none';
    document.querySelector('.calendar-container').style.display = 'block';
    document.querySelector('.history-controls').style.display = 'flex';
    document.querySelector('.workout-history').style.display = 'block';
    
    // Scroll to summary
    document.querySelector('.workout-summary-container').scrollIntoView({ behavior: 'smooth' });
}

function generateDetailedWorkoutItem(workout, viewType) {
    const daysSince = Math.floor((Date.now() - new Date(workout.dateCreated || workout.date)) / (1000 * 60 * 60 * 24));
    const timeAgo = daysSince === 0 ? 'Today' : daysSince === 1 ? 'Yesterday' : `${daysSince} days ago`;
    
    const workoutMinutes = workout.totalSeconds ? Math.floor(workout.totalSeconds / 60) : 0;
    const estimatedCalories = calculateWorkoutCalories(workout);
    
    let workoutTypeIcon = workout.type === 'cardio' ? '🏃' : '💪';
    let workoutTitle = `${workoutTypeIcon} ${workout.workoutType || (workout.type === 'cardio' ? 'Cardio' : 'Strength Training')}`;
    
    let statsHtml = `
        <div class="workout-stat">
            <div class="workout-stat-value">${workout.duration || '0:00'}</div>
            <div class="workout-stat-label">Duration</div>
        </div>
        <div class="workout-stat">
            <div class="workout-stat-value">${estimatedCalories}</div>
            <div class="workout-stat-label">Calories</div>
        </div>
    `;
    
    if (workout.type === 'strength' && workout.exercises) {
        statsHtml += `
            <div class="workout-stat">
                <div class="workout-stat-value">${workout.exercises.length}</div>
                <div class="workout-stat-label">Exercises</div>
            </div>
        `;
        
        const totalSets = workout.exercises.reduce((sum, ex) => sum + (ex.sets?.length || 0), 0);
        statsHtml += `
            <div class="workout-stat">
                <div class="workout-stat-value">${totalSets}</div>
                <div class="workout-stat-label">Total Sets</div>
            </div>
        `;
    }
    
    if (workout.type === 'cardio' && workout.presetSession && workout.targetDuration) {
        const completionRate = Math.round((workout.totalSeconds / workout.targetDuration) * 100);
        statsHtml += `
            <div class="workout-stat">
                <div class="workout-stat-value">${completionRate}%</div>
                <div class="workout-stat-label">Target Hit</div>
            </div>
        `;
    }
    
    return `
        <div class="detailed-workout-item">
            <div class="workout-main-info">
                <div class="workout-title">${workoutTitle}</div>
                <div class="workout-meta">${timeAgo} • ${workout.date}</div>
            </div>
            <div class="workout-stats">
                ${statsHtml}
            </div>
        </div>
    `;
}

function generateWeeklyView(weeklyWorkouts) {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - mondayOffset);
    startOfWeek.setHours(0, 0, 0, 0);
    
    const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const weekDaysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    // Create a map of workouts by date
    const workoutsByDate = new Map();
    weeklyWorkouts.forEach(workout => {
        const workoutDate = workout.dateCreated ? new Date(workout.dateCreated) : new Date(workout.date);
        const dateKey = workoutDate.toDateString();
        if (!workoutsByDate.has(dateKey)) {
            workoutsByDate.set(dateKey, []);
        }
        workoutsByDate.get(dateKey).push(workout);
    });
    
    let weeklyHtml = `
        <div class="weekly-grid-container">
            <div class="weekly-header">
                <h4>Week of ${startOfWeek.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</h4>
            </div>
            <div class="weekly-grid">
    `;
    
    // Generate each day of the week
    for (let i = 0; i < 7; i++) {
        const currentDate = new Date(startOfWeek);
        currentDate.setDate(startOfWeek.getDate() + i);
        const dateKey = currentDate.toDateString();
        const isToday = currentDate.toDateString() === today.toDateString();
        const dayWorkouts = workoutsByDate.get(dateKey) || [];
        
        const dayClass = dayWorkouts.length > 0 ? 'week-day has-workouts' : 'week-day';
        const todayClass = isToday ? ' today' : '';
        
        weeklyHtml += `
            <div class="${dayClass}${todayClass}">
                <div class="week-day-header">
                    <div class="week-day-name">${weekDaysShort[i]}</div>
                    <div class="week-day-date">${currentDate.getDate()}</div>
                </div>
                <div class="week-day-content">
        `;
        
        if (dayWorkouts.length > 0) {
            weeklyHtml += `<div class="workout-indicator">✓</div>`;
            weeklyHtml += `<div class="workout-count">${dayWorkouts.length} workout${dayWorkouts.length > 1 ? 's' : ''}</div>`;
            
            // Show workout details
            dayWorkouts.forEach(workout => {
                const workoutIcon = workout.type === 'cardio' ? '🏃' : '💪';
                const calories = calculateWorkoutCalories(workout);
                weeklyHtml += `
                    <div class="week-workout-item">
                        ${workoutIcon} ${workout.workoutType || (workout.type === 'cardio' ? 'Cardio' : 'Strength')}
                        <div class="week-workout-details">
                            ${workout.duration} • ${calories} cal
                        </div>
                    </div>
                `;
            });
        } else {
            weeklyHtml += `<div class="no-workout">Rest Day</div>`;
        }
        
        weeklyHtml += `
                </div>
            </div>
        `;
    }
    
    weeklyHtml += `
            </div>
        </div>
    `;
    
    // Add weekly summary stats if there are workouts
    if (weeklyWorkouts.length > 0) {
        const totalMinutes = weeklyWorkouts.reduce((sum, w) => sum + (w.totalSeconds ? Math.floor(w.totalSeconds / 60) : 0), 0);
        const totalCalories = weeklyWorkouts.reduce((sum, w) => sum + calculateWorkoutCalories(w), 0);
        const workoutDays = new Set(weeklyWorkouts.map(w => {
            const date = w.dateCreated ? new Date(w.dateCreated) : new Date(w.date);
            return date.toDateString();
        })).size;
        
        weeklyHtml += `
            <div class="weekly-summary">
                <h4>Week Summary</h4>
                <div class="weekly-stats">
                    <div class="weekly-stat">
                        <div class="weekly-stat-value">${weeklyWorkouts.length}</div>
                        <div class="weekly-stat-label">Total Workouts</div>
                    </div>
                    <div class="weekly-stat">
                        <div class="weekly-stat-value">${workoutDays}/7</div>
                        <div class="weekly-stat-label">Active Days</div>
                    </div>
                    <div class="weekly-stat">
                        <div class="weekly-stat-value">${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m</div>
                        <div class="weekly-stat-label">Total Time</div>
                    </div>
                    <div class="weekly-stat">
                        <div class="weekly-stat-value">${totalCalories}</div>
                        <div class="weekly-stat-label">Calories Burned</div>
                    </div>
                </div>
            </div>
        `;
    }
    
    return weeklyHtml;
}

function calculateWorkoutCalories(workout) {
    const workoutMinutes = workout.totalSeconds ? Math.floor(workout.totalSeconds / 60) : 0;
    
    // Get user weight for accurate MET calculations
    const userWeight = userProfile && userProfile.weight ? userProfile.weight : 70; // Default 70kg if no profile
    
    if (workout.type === 'cardio') {
        // MET values for different cardio activities
        const cardioMETValues = {
            'rope-jumping': 12.3,
            'shadow-boxing': 7.8,
            'running': 9.8,
            'hiit': 8.0
        };
        
        const workoutTypeKey = workout.workoutType?.toLowerCase().replace(/\s+/g, '-');
        const metValue = cardioMETValues[workoutTypeKey] || 7.0; // Default MET value
        
        // MET formula: kcal = MET × 3.5 × kg / 200 × minutes
        const calories = metValue * 3.5 * userWeight / 200 * workoutMinutes;
        return Math.round(calories);
    } else {
        // Strength training MET value (varies by intensity)
        const strengthMET = 6.0; // Moderate intensity strength training
        const calories = strengthMET * 3.5 * userWeight / 200 * workoutMinutes;
        return Math.round(calories);
    }
}

function updateWorkoutHistory() {
    const historyList = document.getElementById('workout-history-list');
    const workouts = workoutStorage.getAllWorkouts();

    // Update summary stats
    updateWorkoutSummary();

    if (workouts.length === 0) {
        historyList.innerHTML = '<p style="text-align: center; color: #666;">No workouts recorded yet. Start your first workout!</p>';
        return;
    }

    historyList.innerHTML = workouts.map(workout => {
        const daysSince = Math.floor((Date.now() - new Date(workout.dateCreated || workout.date)) / (1000 * 60 * 60 * 24));
        const timeAgo = daysSince === 0 ? 'Today' : daysSince === 1 ? 'Yesterday' : `${daysSince} days ago`;

        if (workout.type === 'cardio') {
            let cardioDetails = `Duration: ${workout.duration} • Date: ${workout.date}`;
            
            // Add target completion info if it's a preset session
            if (workout.presetSession && workout.targetDuration) {
                const completionRate = Math.round((workout.totalSeconds / workout.targetDuration) * 100);
                const targetMins = Math.floor(workout.targetDuration / 60);
                const targetSecs = workout.targetDuration % 60;
                const targetTime = `${targetMins}:${targetSecs.toString().padStart(2, '0')}`;
                cardioDetails += `<br>Target: ${targetTime} • Completion: ${completionRate}%`;
            }
            
            return `
                <div class="history-item">
                    <div class="history-header">
                        <strong>🏃 ${workout.workoutType || 'Cardio'}</strong>
                        <span>${timeAgo}</span>
                    </div>
                    <div class="history-details">
                        ${cardioDetails}
                        ${workout.notes ? `<br>Notes: ${workout.notes}` : ''}
                    </div>
                </div>
            `;
        } else {
            // Enhanced strength training display with detailed exercise info
            let strengthDetails = `Duration: ${workout.duration} • Exercises: ${workout.exercises?.length || 0}`;
            
            // Add detailed exercise breakdown
            const exerciseDetails = workout.exercises?.map(exercise => {
                const totalSets = exercise.sets?.length || 0;
                const totalVolume = exercise.sets?.reduce((sum, set) => sum + (set.weight * set.reps), 0) || 0;
                const maxWeight = exercise.sets?.reduce((max, set) => Math.max(max, set.weight), 0) || 0;
                
                let exerciseInfo = `<div class="exercise-detail">
                    <strong>${exercise.name}</strong> - ${totalSets} sets`;
                
                if (maxWeight > 0) {
                    exerciseInfo += ` • Max: ${maxWeight}kg`;
                }
                
                if (totalVolume > 0) {
                    exerciseInfo += ` • Volume: ${totalVolume.toLocaleString()}kg`;
                }
                
                // Add individual set details
                const setDetails = exercise.sets?.map((set, index) => 
                    `Set ${index + 1}: ${set.weight}kg × ${set.reps}`
                ).join(', ') || '';
                
                if (setDetails) {
                    exerciseInfo += `<br><span class="set-details">${setDetails}</span>`;
                }
                
                exerciseInfo += `</div>`;
                return exerciseInfo;
            }).join('') || '<div>No exercise details available</div>';

            return `
                <div class="history-item strength-workout">
                    <div class="history-header">
                        <strong>💪 ${workout.workoutType || 'Strength Training'}</strong>
                        <span>${timeAgo}</span>
                    </div>
                    <div class="history-details">
                        ${strengthDetails}<br>
                        <div class="exercises-breakdown">
                            ${exerciseDetails}
                        </div>
                    </div>
                </div>
            `;
        }
    }).join('');
}

function exportWorkouts() {
    try {
        const data = workoutStorage.exportWorkouts();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fittracker-workouts-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showNotification('Workouts exported successfully!', 'success');
    } catch (error) {
        showNotification('Error exporting workouts', 'error');
        console.error(error);
    }
}

function clearAllData() {
    if (confirm('Are you sure you want to delete ALL workout data? This cannot be undone.')) {
        workoutStorage.clearAllWorkouts();
        updateWorkoutHistory();
        showNotification('All workout data cleared', 'info');
    }
}

// ==================== UTILITY FUNCTIONS ====================

// Vibration and Sound Functions
function playTargetCompleteNotification() {
    // Vibrate if supported (mobile devices)
    if ('vibrate' in navigator) {
        // Pattern: vibrate for 200ms, pause 100ms, vibrate for 200ms, pause 100ms, vibrate for 400ms
        navigator.vibrate([200, 100, 200, 100, 400]);
    }
    
    // Play sound using Web Audio API
    try {
        playSuccessSound();
    } catch (error) {
        console.log('Sound not available');
    }
}

function playSuccessSound() {
    // Create audio context for playing completion sound
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Create a simple success sound (ascending notes)
    const playNote = (frequency, startTime, duration) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(frequency, startTime);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
    };
    
    const now = audioContext.currentTime;
    playNote(523, now, 0.2); // C5
    playNote(659, now + 0.2, 0.2); // E5
    playNote(784, now + 0.4, 0.4); // G5
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 10px;
        color: white;
        font-weight: 600;
        z-index: 1000;
        max-width: 300px;
        word-wrap: break-word;
        animation: slideIn 0.3s ease;
    `;

    // Set background color based on type
    switch (type) {
        case 'success':
            notification.style.background = '#28a745';
            break;
        case 'error':
            notification.style.background = '#dc3545';
            break;
        case 'info':
            notification.style.background = '#17a2b8';
            break;
        default:
            notification.style.background = '#6c757d';
    }

    notification.textContent = message;
    document.body.appendChild(notification);

    // Auto-remove after 3 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }
    }, 3000);
}

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// ==================== PROFILE FUNCTIONS ====================

function initializeProfile() {
    loadUserProfile();
    updateBMI();
    
    // Add event listeners for profile form inputs
    const profileInputs = ['user-gender', 'user-age', 'user-height', 'user-weight', 'user-waist'];
    profileInputs.forEach(inputId => {
        const input = document.getElementById(inputId);
        if (input) {
            input.addEventListener('input', updateBMI);
        }
    });
}

function loadUserProfile() {
    try {
        const savedProfile = localStorage.getItem('fittracker-profile');
        if (savedProfile) {
            userProfile = JSON.parse(savedProfile);
            
            // Populate form fields
            if (userProfile.gender) document.getElementById('user-gender').value = userProfile.gender;
            if (userProfile.age) document.getElementById('user-age').value = userProfile.age;
            if (userProfile.height) document.getElementById('user-height').value = userProfile.height;
            if (userProfile.weight) document.getElementById('user-weight').value = userProfile.weight;
            if (userProfile.waist) document.getElementById('user-waist').value = userProfile.waist;
            
            updateBMI();
        } else {
            userProfile = {
                gender: '',
                age: '',
                height: '',
                weight: ''
            };
        }
    } catch (error) {
        console.error('Error loading user profile:', error);
        userProfile = {
            gender: '',
            age: '',
            height: '',
            weight: ''
        };
    }
}

function saveUserProfile() {
    console.log('saveUserProfile called');
    
    const genderElement = document.getElementById('user-gender');
    const ageElement = document.getElementById('user-age');
    const heightElement = document.getElementById('user-height');
    const weightElement = document.getElementById('user-weight');
    const waistElement = document.getElementById('user-waist');
    
    if (!genderElement || !ageElement || !heightElement || !weightElement) {
        console.error('Form elements not found');
        showNotification('Form elements not found', 'error');
        return;
    }
    
    const gender = genderElement.value;
    const age = parseInt(ageElement.value);
    const height = parseFloat(heightElement.value);
    const weight = parseFloat(weightElement.value);
    const waist = waistElement.value ? parseFloat(waistElement.value) : null;
    
    console.log('Form values:', { gender, age, height, weight, waist });
    
    // Validate inputs
    if (!gender) {
        showNotification('Please select your gender', 'error');
        return;
    }
    
    if (!age || isNaN(age) || age < 13 || age > 120) {
        showNotification('Please enter a valid age (13-120 years)', 'error');
        return;
    }
    
    if (!height || isNaN(height) || height < 100 || height > 250) {
        showNotification('Please enter a valid height (100-250 cm)', 'error');
        return;
    }
    
    if (!weight || isNaN(weight) || weight < 30 || weight > 300) {
        showNotification('Please enter a valid weight (30-300 kg)', 'error');
        return;
    }
    
    userProfile = {
        gender,
        age,
        height,
        weight,
        waist,
        lastUpdated: new Date().toISOString()
    };
    
    try {
        localStorage.setItem('fittracker-profile', JSON.stringify(userProfile));
        console.log('Profile saved to localStorage:', userProfile);
        updateBMI();
        showNotification('Profile saved successfully!', 'success');
    } catch (error) {
        console.error('Error saving profile:', error);
        showNotification(`Error saving profile: ${error.message}`, 'error');
    }
}

function clearUserProfile() {
    if (confirm('Are you sure you want to clear your profile data? This cannot be undone.')) {
        localStorage.removeItem('fittracker-profile');
        userProfile = {
            gender: '',
            age: '',
            height: '',
            weight: ''
        };
        
        // Clear form fields
        document.getElementById('user-gender').value = '';
        document.getElementById('user-age').value = '';
        document.getElementById('user-height').value = '';
        document.getElementById('user-weight').value = '';
        document.getElementById('user-waist').value = '';
        
        updateBMI();
        showNotification('Profile data cleared', 'info');
    }
}

function updateBMI() {
    const height = parseFloat(document.getElementById('user-height').value);
    const weight = parseFloat(document.getElementById('user-weight').value);
    const gender = document.getElementById('user-gender').value;
    const age = parseInt(document.getElementById('user-age').value);
    const waist = parseFloat(document.getElementById('user-waist').value);
    
    const bmiDisplay = document.getElementById('bmi-value');
    const bmiCategory = document.getElementById('bmi-category');
    const bmiDescription = document.getElementById('bmi-description');
    const waistHeightDisplay = document.getElementById('waist-height-ratio');
    
    // Update waist-to-height ratio assessment
    if (height && waist && height > 0 && waist > 0) {
        const waistHeightRatio = waist / height;
        let riskLevel, riskDescription, riskColor;
        
        if (waistHeightRatio < 0.4) {
            riskLevel = 'Very Low Risk';
            riskDescription = 'Excellent waist-to-height ratio';
            riskColor = '#10b981'; // Green
        } else if (waistHeightRatio < 0.5) {
            riskLevel = 'Low Risk';
            riskDescription = 'Good waist-to-height ratio';
            riskColor = '#10b981'; // Green
        } else if (waistHeightRatio < 0.6) {
            riskLevel = 'Moderate Risk';
            riskDescription = 'Increased cardio-metabolic risk';
            riskColor = '#f59e0b'; // Orange
        } else {
            riskLevel = 'High Risk';
            riskDescription = 'Consider waist reduction for health';
            riskColor = '#ef4444'; // Red
        }
        
        waistHeightDisplay.innerHTML = `
            <strong style="color: ${riskColor}">Ratio: ${waistHeightRatio.toFixed(2)} • ${riskLevel}</strong><br>
            <span style="font-size: 0.85rem">${riskDescription} (Target: < 0.5)</span>
        `;
    } else {
        waistHeightDisplay.textContent = 'Enter waist measurement for cardio-metabolic risk screening';
    }
    
    if (!height || !weight || height <= 0 || weight <= 0) {
        bmiDisplay.textContent = '--';
        bmiCategory.textContent = 'Enter height & weight';
        bmiDescription.textContent = 'Complete your profile to calculate BMI and metabolic metrics';
        return;
    }
    
    // Calculate BMI (weight in kg / height in meters squared)
    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);
    
    // Calculate BMR using Mifflin-St Jeor equation
    let bmr = 0;
    if (gender && age) {
        if (gender === 'male') {
            bmr = 10 * weight + 6.25 * height - 5 * age + 5;
        } else if (gender === 'female') {
            bmr = 10 * weight + 6.25 * height - 5 * age - 161;
        } else {
            // Use average for non-binary
            bmr = 10 * weight + 6.25 * height - 5 * age - 78;
        }
    }
    
    // Calculate TDEE (using moderate activity factor as baseline)
    const tdee = bmr * 1.55; // Moderate activity level
    
    // Update display
    bmiDisplay.textContent = bmi.toFixed(1);
    
    // Determine BMI category and enhanced description with metabolic info
    let category, description;
    if (bmi < 18.5) {
        category = 'Underweight';
        description = 'Consider gaining weight with proper nutrition and exercise';
    } else if (bmi < 25) {
        category = 'Normal Weight';
        description = 'Great! Maintain your healthy weight with regular exercise';
    } else if (bmi < 30) {
        category = 'Overweight';
        description = 'Consider weight loss through diet and increased activity';
    } else {
        category = 'Obese';
        description = 'Consider consulting healthcare professionals for weight management';
    }
    
    // Add BMR and TDEE info if available
    if (bmr > 0) {
        description += ` • BMR: ${Math.round(bmr)} cal/day • TDEE: ${Math.round(tdee)} cal/day`;
    }
    
    bmiCategory.textContent = category;
    bmiDescription.textContent = description;
    
    // Update BMI color based on category
    const bmiElement = document.getElementById('bmi-value');
    if (bmi < 18.5 || bmi >= 30) {
        bmiElement.style.color = 'var(--tesla-red)';
    } else if (bmi < 25) {
        bmiElement.style.color = '#10b981'; // Green for normal
    } else {
        bmiElement.style.color = '#f59e0b'; // Orange for overweight
    }
}

function getUserProfile() {
    return userProfile;
}