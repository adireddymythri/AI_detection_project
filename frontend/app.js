// static/js/api.js

class VisionAidedAPI {
    constructor() {
        this.baseURL = window.location.origin;
        this.csrfToken = this.getCSRFToken();
    }

    // Get CSRF token
    getCSRFToken() {
        let csrfToken = '';
        const csrfInput = document.querySelector('[name=csrfmiddlewaretoken]');
        if (csrfInput) {
            csrfToken = csrfInput.value;
        }
        if (!csrfToken) {
            csrfToken = this.getCookie('csrftoken');
        }
        return csrfToken;
    }

    // Get cookie value by name
    getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }

    // Generic API request method
    async makeRequest(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        
        // Get token from localStorage for authenticated requests
        const token = localStorage.getItem('authToken');
        
        const defaultHeaders = {
            'X-CSRFToken': this.csrfToken,
        };
        
        // Add Authorization header if token exists
        if (token) {
            defaultHeaders['Authorization'] = `Token ${token}`;
        }
        
        const config = {
            headers: {
                ...defaultHeaders,
                ...options.headers
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            } else {
                return await response.text();
            }
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    // Authentication APIs
    async loginUser(email, password) {
        return await this.makeRequest('/api/auth/login/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });
    }

    async registerUser(userData) {
        return await this.makeRequest('/api/auth/registration/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(userData)
        });
    }

    async logoutUser() {
        const result = await this.makeRequest('/api/auth/logout/', {
            method: 'POST'
        });
        // Clear token on logout
        localStorage.removeItem('authToken');
        return result;
    }

    async getCurrentUser() {
        return await this.makeRequest('/api/auth/user/');
    }

    // Video Processing APIs
    async uploadVideo(file, onProgress = null) {
        const formData = new FormData();
        formData.append('video', file);
        
        const options = {
            method: 'POST',
            body: formData
        };

        if (onProgress) {
            const xhr = new XMLHttpRequest();
            
            return new Promise((resolve, reject) => {
                xhr.upload.addEventListener('progress', (event) => {
                    if (event.lengthComputable) {
                        const percentComplete = (event.loaded / event.total) * 100;
                        onProgress(percentComplete);
                    }
                });

                xhr.addEventListener('load', () => {
                    if (xhr.status === 200) {
                        try {
                            resolve(JSON.parse(xhr.responseText));
                        } catch (e) {
                            resolve(xhr.responseText);
                        }
                    } else {
                        reject(new Error(`Upload failed: ${xhr.status}`));
                    }
                });

                xhr.addEventListener('error', () => {
                    reject(new Error('Upload failed'));
                });

                xhr.open('POST', `${this.baseURL}/api/upload-video/`);
                xhr.setRequestHeader('X-CSRFToken', this.csrfToken);
                
                // Add authorization header if token exists
                const token = localStorage.getItem('authToken');
                if (token) {
                    xhr.setRequestHeader('Authorization', `Token ${token}`);
                }
                
                xhr.send(formData);
            });
        } else {
            return await this.makeRequest('/api/upload-video/', options);
        }
    }

    async getVideoStatus(videoId) {
        return await this.makeRequest(`/api/video-status/${videoId}/`);
    }

    async getProcessedVideos() {
        return await this.makeRequest('/api/processed-videos/');
    }

    async getVideoDetails(videoId) {
        return await this.makeRequest(`/api/video-details/${videoId}/`);
    }

    async deleteVideo(videoId) {
        return await this.makeRequest(`/api/delete-video/${videoId}/`, {
            method: 'DELETE'
        });
    }

    // Utility functions
    showNotification(message, type = 'info') {
        // Simple notification - you can enhance this later
        alert(`${type.toUpperCase()}: ${message}`);
    }

    validateVideoFile(file) {
        const validTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm'];
        const maxSize = 500 * 1024 * 1024; // 500MB
        
        if (!validTypes.includes(file.type)) {
            throw new Error('Invalid file type. Please upload a video file.');
        }
        
        if (file.size > maxSize) {
            throw new Error('File size too large. Maximum size is 500MB.');
        }
        
        return true;
    }

    isAuthenticated() {
        return !!localStorage.getItem('authToken');
    }
}

// Create global instance
const visionAidedAPI = new VisionAidedAPI();

// Form Handlers
async function handleLogin(event) {
    event.preventDefault();
    
    const form = event.target;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    try {
        const result = await visionAidedAPI.loginUser(email, password);
        
        if (result.key) {
            // Store the token for future API calls
            localStorage.setItem('authToken', result.key);
            visionAidedAPI.showNotification('Login successful! Redirecting...', 'success');
            
            // Redirect to new.html
            setTimeout(() => {
                window.location.href = 'new.html';
            }, 1000);
        } else {
            visionAidedAPI.showNotification('Login failed. Please check your credentials.', 'error');
        }
    } catch (error) {
        visionAidedAPI.showNotification('Login error: ' + error.message, 'error');
    }
}

async function handleSignup(event) {
    event.preventDefault();
    
    const form = event.target;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password')?.value || password;
    
    try {
        const result = await visionAidedAPI.registerUser({
            email: email,
            password1: password,
            password2: confirmPassword
        });
        
        if (result.detail === 'Verification e-mail sent.' || result.key) {
            visionAidedAPI.showNotification('Registration successful!', 'success');
            
            // If we get a token directly, store it and redirect
            if (result.key) {
                localStorage.setItem('authToken', result.key);
            }
            
            // Redirect to new.html
            setTimeout(() => {
                window.location.href = 'new.html';
            }, 1500);
        }
    } catch (error) {
        visionAidedAPI.showNotification('Registration error: ' + error.message, 'error');
    }
}

async function handleLogout() {
    try {
        await visionAidedAPI.logoutUser();
        visionAidedAPI.showNotification('Logged out successfully', 'success');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1000);
    } catch (error) {
        visionAidedAPI.showNotification('Logout error: ' + error.message, 'error');
    }
}

async function handleVideoUpload(event) {
    event.preventDefault();
    
    const form = event.target;
    const fileInput = document.getElementById('video-file');
    const file = fileInput.files[0];
    
    if (!file) {
        visionAidedAPI.showNotification('Please select a video file', 'error');
        return;
    }
    
    try {
        visionAidedAPI.validateVideoFile(file);
        visionAidedAPI.showNotification('Uploading video...', 'info');
        
        const result = await visionAidedAPI.uploadVideo(file, (progress) => {
            console.log(`Upload progress: ${progress.toFixed(2)}%`);
        });
        
        visionAidedAPI.showNotification('Video uploaded successfully!', 'success');
        
        // You can handle the response here (redirect to processing page, etc.)
        if (result.video_id) {
            // Redirect to processing page or show results
            setTimeout(() => {
                window.location.href = `processing.html?video_id=${result.video_id}`;
            }, 2000);
        }
    } catch (error) {
        visionAidedAPI.showNotification('Upload error: ' + error.message, 'error');
    }
}

// Auto-initialize form handlers when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Signup form
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }
    
    // Video upload form
    const uploadForm = document.getElementById('upload-form');
    if (uploadForm) {
        uploadForm.addEventListener('submit', handleVideoUpload);
    }
    
    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // Check authentication on protected pages
    if (window.location.pathname.includes('new.html') || 
        window.location.pathname.includes('dashboard.html')) {
        if (!visionAidedAPI.isAuthenticated()) {
            visionAidedAPI.showNotification('Please login first', 'error');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        }
    }
});

// Make functions globally available
window.handleLogin = handleLogin;
window.handleSignup = handleSignup;
window.handleLogout = handleLogout;
window.handleVideoUpload = handleVideoUpload;
window.visionAidedAPI = visionAidedAPI;