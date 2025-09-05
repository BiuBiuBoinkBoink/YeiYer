// Local Storage Management for Workout Data
class WorkoutStorage {
    constructor() {
        this.workouts = this.loadWorkouts();
    }

    // Load workouts from localStorage
    loadWorkouts() {
        try {
            const stored = localStorage.getItem('fittracker-workouts');
            return stored ? JSON.parse(stored) : [];
        } catch (error) {
            console.error('Error loading workouts:', error);
            return [];
        }
    }

    // Save workouts to localStorage
    saveWorkouts() {
        try {
            localStorage.setItem('fittracker-workouts', JSON.stringify(this.workouts));
            return true;
        } catch (error) {
            console.error('Error saving workouts:', error);
            return false;
        }
    }

    // Add new workout
    addWorkout(workout) {
        workout.id = Date.now() + Math.random();
        workout.dateCreated = new Date().toISOString();
        this.workouts.unshift(workout); // Add to beginning
        this.saveWorkouts();
        return workout.id;
    }

    // Get all workouts
    getAllWorkouts() {
        return this.workouts;
    }

    // Get workout by ID
    getWorkout(id) {
        return this.workouts.find(w => w.id === id);
    }

    // Update workout
    updateWorkout(id, updatedData) {
        const index = this.workouts.findIndex(w => w.id === id);
        if (index !== -1) {
            this.workouts[index] = { ...this.workouts[index], ...updatedData };
            this.saveWorkouts();
            return true;
        }
        return false;
    }

    // Delete workout
    deleteWorkout(id) {
        const index = this.workouts.findIndex(w => w.id === id);
        if (index !== -1) {
            this.workouts.splice(index, 1);
            this.saveWorkouts();
            return true;
        }
        return false;
    }

    // Clear all workouts
    clearAllWorkouts() {
        this.workouts = [];
        localStorage.removeItem('fittracker-workouts');
        return true;
    }

    // Export workouts as JSON
    exportWorkouts() {
        const data = {
            exported: new Date().toISOString(),
            version: '1.0.0',
            workouts: this.workouts
        };
        return JSON.stringify(data, null, 2);
    }

    // Import workouts from JSON
    importWorkouts(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            if (data.workouts && Array.isArray(data.workouts)) {
                this.workouts = [...this.workouts, ...data.workouts];
                this.saveWorkouts();
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error importing workouts:', error);
            return false;
        }
    }

    // Get workout statistics
    getStats() {
        const totalWorkouts = this.workouts.length;
        const cardioWorkouts = this.workouts.filter(w => w.type === 'cardio').length;
        const strengthWorkouts = this.workouts.filter(w => w.type === 'strength').length;

        // Calculate total workout time (in minutes)
        const totalMinutes = this.workouts.reduce((sum, workout) => {
            if (workout.duration) {
                const [mins, secs] = workout.duration.split(':').map(Number);
                return sum + mins + (secs / 60);
            }
            return sum;
        }, 0);

        return {
            totalWorkouts,
            cardioWorkouts,
            strengthWorkouts,
            totalHours: Math.round(totalMinutes / 60 * 10) / 10,
            avgWorkoutTime: totalWorkouts > 0 ? Math.round(totalMinutes / totalWorkouts) : 0
        };
    }
}

// Initialize storage
const workoutStorage = new WorkoutStorage();