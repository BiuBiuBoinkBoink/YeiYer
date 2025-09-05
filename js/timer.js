// Timer Management
class Timer {
    constructor(displayId) {
        this.seconds = 0;
        this.interval = null;
        this.running = false;
        this.displayId = displayId;
        this.startTime = null;
        this.pausedTime = 0;
        this.isCountdown = false;
        this.initialSeconds = 0;
        this.onComplete = null;
    }

    start() {
        if (!this.running) {
            this.running = true;
            this.startTime = Date.now() - (this.pausedTime * 1000);
            this.interval = setInterval(() => {
                if (this.isCountdown) {
                    const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
                    this.seconds = Math.max(0, this.initialSeconds - elapsed);
                    
                    if (this.seconds <= 0) {
                        this.complete();
                        return;
                    }
                } else {
                    this.seconds = Math.floor((Date.now() - this.startTime) / 1000);
                }
                this.updateDisplay();
            }, 1000);
        }
    }

    pause() {
        if (this.running) {
            this.running = false;
            if (this.isCountdown) {
                const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
                this.pausedTime = elapsed;
            } else {
                this.pausedTime = this.seconds;
            }
            clearInterval(this.interval);
        }
    }

    reset() {
        this.running = false;
        clearInterval(this.interval);
        this.seconds = this.isCountdown ? this.initialSeconds : 0;
        this.pausedTime = 0;
        this.startTime = null;
        this.updateDisplay();
    }

    setCountdown(minutes, seconds = 0) {
        this.isCountdown = true;
        this.initialSeconds = (minutes * 60) + seconds;
        this.seconds = this.initialSeconds;
        this.pausedTime = 0;
        this.updateDisplay();
    }

    setCountUp() {
        this.isCountdown = false;
        this.initialSeconds = 0;
        this.seconds = 0;
        this.pausedTime = 0;
        this.updateDisplay();
    }

    complete() {
        this.running = false;
        clearInterval(this.interval);
        this.seconds = 0;
        this.updateDisplay();
        
        // Play alarm sound
        this.playAlarm();
        
        // Show notification
        this.showTimerCompleteNotification();
        
        // Call completion callback if set
        if (this.onComplete) {
            this.onComplete();
        }
    }

    playAlarm() {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create alarm sound - series of beeps
            const playBeep = (frequency, startTime, duration) => {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioContext.destination);
                
                oscillator.frequency.setValueAtTime(frequency, startTime);
                oscillator.type = 'square';
                
                gainNode.gain.setValueAtTime(0.4, startTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
                
                oscillator.start(startTime);
                oscillator.stop(startTime + duration);
            };
            
            const now = audioContext.currentTime;
            // Create alarm pattern: 3 beeps, pause, 3 beeps
            for (let i = 0; i < 3; i++) {
                playBeep(800, now + (i * 0.2), 0.15);
                playBeep(800, now + 1 + (i * 0.2), 0.15);
            }
        } catch (error) {
            console.log('Audio not available');
        }
        
        // Vibrate if supported
        if ('vibrate' in navigator) {
            navigator.vibrate([500, 200, 500, 200, 500]);
        }
    }

    showTimerCompleteNotification() {
        // Create visual notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #dc3545;
            color: white;
            padding: 30px 40px;
            border-radius: 15px;
            font-size: 24px;
            font-weight: bold;
            z-index: 10000;
            text-align: center;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            animation: pulse 1s infinite;
        `;
        notification.innerHTML = `
            <div>⏰ TIME'S UP! ⏰</div>
            <div style="font-size: 16px; margin-top: 10px;">Timer completed</div>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'fadeOut 0.5s ease';
                setTimeout(() => {
                    if (notification.parentNode) {
                        document.body.removeChild(notification);
                    }
                }, 500);
            }
        }, 5000);
    }

    updateDisplay() {
        const minutes = Math.floor(this.seconds / 60);
        const seconds = this.seconds % 60;
        const display = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        const element = document.getElementById(this.displayId);
        if (element) {
            element.textContent = display;
            
            // Add visual warning when countdown is low
            if (this.isCountdown && this.seconds <= 10 && this.seconds > 0) {
                element.style.color = '#dc3545';
                element.style.animation = 'pulse 1s infinite';
            } else {
                element.style.color = '';
                element.style.animation = '';
            }
        }
    }

    getFormattedTime() {
        const minutes = Math.floor(this.seconds / 60);
        const seconds = this.seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    getSeconds() {
        return this.seconds;
    }

    setOnComplete(callback) {
        this.onComplete = callback;
    }
}

// Timer instances
let cardioTimer = new Timer('cardio-timer');
let workoutTimer = new Timer('workout-duration');