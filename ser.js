const API_BASE = 'http://127.0.0.1:5000/api';

let tweets = [];
let filter = 'all';

// API helper functions
async function apiCall(endpoint, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    showToast('Error connecting to server');
    throw error;
  }
}

async function loadTweets() {
  try {
    tweets = await apiCall(`/tweets?filter=${filter}`);
    renderFeed();
    updateStats();
  } catch (error) {
    console.error('Failed to load tweets:', error);
  }
}

async function postTweet(){
  const ta=document.getElementById('compose-area');
  const txt=ta.value.trim();
  if(!txt)return;
  
  try {
    // Post directly to /analyze endpoint (saves to database)
    const response = await fetch("http://127.0.0.1:5000/analyze", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: txt })
    });
    
    const sentimentResult = await response.json();
    
    ta.value='';
    showToast(`Posted! Sentiment: ${sentimentResult.sentiment}`);
    await loadPosts(); 
    loadAnalytics(); // 🔥 update chart 
  } catch (error) {
    console.error('Failed to post tweet:', error);
    showToast('Error posting tweet');
  }
}

async function rate(id,rating){
  try {
    await apiCall(`/tweets/${id}/rate`, {
      method: 'PUT',
      body: JSON.stringify({ rating })
    });
    await loadTweets();
  } catch (error) {
    console.error('Failed to rate tweet:', error);
  }
}

async function deleteTweet(id){
  try {
    await apiCall(`/tweets/${id}`, {
      method: 'DELETE'
    });
    await loadTweets();
  } catch (error) {
    console.error('Failed to delete tweet:', error);
  }
}

async function setFilter(f){
  filter=f;
  ['all','unrated','good','bad','worst'].forEach(x=>{
    document.getElementById('f-'+x)?.classList.toggle('active',x===f);
  });
  await loadTweets();
}

function renderFeed(){
  const feed=document.getElementById('feed');
  const visible=tweets.filter(t=>filter==='all'||(filter==='unrated'&&!t.rating)||t.rating===filter);
  if(!visible.length){feed.innerHTML='<div class="empty">No tweets here yet</div>';return;}
  feed.innerHTML=visible.map(t=>{
    // Add sentiment class to tweet container
    let sentimentClass = '';
    if (t.sentiment) {
      if (t.sentiment.toLowerCase().includes('positive')) {
        sentimentClass = 'positive';
      } else if (t.sentiment.toLowerCase().includes('negative')) {
        sentimentClass = 'negative';
      } else {
        sentimentClass = 'neutral';
      }
    }
    
    console.log(`Tweet ${t.id}: sentiment="${t.sentiment}", class="${sentimentClass}"`);
    
    return `
    <div class="tweet ${t.rating?'rated-'+t.rating:''} ${sentimentClass}" id="tw-${t.id}">
      <div class="avatar" style="background:${t.color}">${t.avatar}</div>
      <div class="tweet-body">
        <div class="tweet-header">
          <span class="tweet-name">${t.handle.replace('@','').replace('_',' ')}</span>
          <span class="tweet-handle">${t.handle}</span>
          <span class="tweet-time">${t.time}</span>
        </div>
        <div class="tweet-text">${escHtml(t.text)}</div>
        ${t.sentiment ? `
          <div class="sentiment-bar">
            <span style="font-size:11px;color:var(--color-text-tertiary);margin-right:2px">Sentiment:</span>
            <span class="sentiment-badge ${t.sentiment.toLowerCase().includes('positive') ? 'positive' : t.sentiment.toLowerCase().includes('negative') ? 'negative' : 'neutral'}">
              ${t.sentiment} (${t.polarity !== undefined ? t.polarity.toFixed(2) : 'N/A'})
            </span>
            <span style="margin-left:auto;cursor:pointer;font-size:12px;color:var(--color-text-tertiary)" onclick="deleteTweet(${t.id})">✕</span>
          </div>
        ` : `
          <div class="sentiment-bar">
            <span style="margin-left:auto;cursor:pointer;font-size:12px;color:var(--color-text-tertiary)" onclick="deleteTweet(${t.id})">✕</span>
          </div>
        `}
      </div>
    </div>
  `;
  }).join('');
}

function escHtml(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}

async function updateStats(){
  try {
    const tweets_response = await apiCall('/tweets');
    const tweets = tweets_response;
    
    const total = tweets.length;
    const positive = tweets.filter(t => t.sentiment && t.sentiment.toLowerCase().includes('positive')).length;
    const negative = tweets.filter(t => t.sentiment && t.sentiment.toLowerCase().includes('negative')).length;
    const neutral = tweets.filter(t => t.sentiment && t.sentiment.toLowerCase().includes('neutral')).length;
    const analyzed = positive + negative + neutral;
    
    document.getElementById('s-total').textContent = total;
    document.getElementById('s-positive').textContent = positive;
    document.getElementById('s-negative').textContent = negative;
    document.getElementById('s-neutral').textContent = neutral;
    document.getElementById('s-analyzed').textContent = analyzed + ' / ' + total;
  } catch (error) {
    console.error('Failed to update stats:', error);
  }
}

async function exportJSON(){
  try {
    const data = await apiCall('/export/json');
    download('training_data.json', JSON.stringify(data, null, 2), 'application/json');
  } catch (error) {
    console.error('Failed to export JSON:', error);
  }
}

async function exportCSV(){
  try {
    const response = await fetch(`${API_BASE}/export/csv`);
    const blob = await response.blob();
    download('training_data.csv', blob, 'text/csv');
  } catch (error) {
    console.error('Failed to export CSV:', error);
  }
}


function download(name,content,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;a.click();
  showToast('Downloaded '+name);
}

async function bulkImport(){
  const ta=document.getElementById('bulk-area');
  const lines=ta.value.split('\n').map(x=>x.trim()).filter(Boolean);
  if(!lines.length)return;
  
  try {
    const result = await apiCall('/tweets/bulk', {
      method: 'POST',
      body: JSON.stringify({ tweets: lines })
    });
    ta.value='';
    showToast(result.message || 'Imported tweets');
    await loadTweets();
  } catch (error) {
    console.error('Failed to import tweets:', error);
  }
}

function showToast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2200);
}

function sendPrompt(prompt) {
  window.open(`https://chat.openai.com/?q=${encodeURIComponent(prompt)}`, '_blank');
}

// Initialize the app with sample data
async function initializeApp() {
  try {
    await apiCall('/initialize', {
      method: 'POST'
    });
    await loadTweets();
  } catch (error) {
    console.error('Failed to initialize app:', error);
  }
}

// Sentiment Analysis Function
async function analyzeSentiment(text) {
    const response = await fetch("http://127.0.0.1:5001/analyze", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: text })
    });

    const data = await response.json();
    return data;
}

// Test Sentiment Analysis Function
async function testSentiment() {
  const ta = document.getElementById('compose-area');
  const txt = ta.value.trim();
  if (!txt) {
    showToast('Please enter some text to analyze');
    return;
  }
  
  try {
    const result = await analyzeSentiment(txt);
    showToast(`Sentiment: ${result.sentiment} (Polarity: ${result.polarity.toFixed(2)})`);
    console.log('Sentiment Analysis Result:', result);
  } catch (error) {
    console.error('Sentiment analysis failed:', error);
    showToast('Error analyzing sentiment');
  }
}

// Load posts from database
async function loadPosts() {
    try {
        const response = await fetch("http://127.0.0.1:5000/posts");
        const posts = await response.json();
        
        // Store all posts for filtering
        allPosts = posts;

        const feed = document.getElementById("feed");
        feed.innerHTML = "";

        posts.forEach(post => {
            const postDiv = document.createElement("div");
            postDiv.className = "post";
            
            // Add sentiment class
            if (post.sentiment.includes("Positive")) {
                postDiv.classList.add("positive");
            } else if (post.sentiment.includes("Negative")) {
                postDiv.classList.add("negative");
            } else {
                postDiv.classList.add("neutral");
            }

            postDiv.innerHTML = `
            <div style="position: relative;">
                <div class="post-content" id="content-${post.id}">
                    <p>${post.text}</p>
                    <p><strong>${post.sentiment}</strong></p>
                    ${post.suggestion ? `<p class="suggestion">${post.suggestion}</p>` : ""}
                </div>
                <div class="post-edit" id="edit-${post.id}" style="display: none;">
                    <textarea id="textarea-${post.id}" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; resize: vertical;">${post.text}</textarea>
                    <div style="margin-top: 8px;">
                        <button onclick="saveEdit(${post.id})" class="save-btn">💾 Save</button>
                        <button onclick="cancelEdit(${post.id})" class="cancel-btn">❌ Cancel</button>
                    </div>
                </div>
                <div class="post-actions">
                    <button onclick="enableEdit(${post.id})" 
                            class="edit-btn" 
                            data-post-id="${post.id}">
                        ✏️ Edit
                    </button>
                    <button onclick="confirmDelete(${post.id}, this)" 
                            class="delete-btn" 
                            data-post-id="${post.id}">
                        🗑️ Delete
                    </button>
                </div>
            </div>
            `;

            feed.appendChild(postDiv);
        });
    } catch (error) {
        console.error('Failed to load posts:', error);
    }
}

function enableEdit(postId) {
    document.getElementById(`content-${postId}`).style.display = 'none';
    document.getElementById(`edit-${postId}`).style.display = 'block';
    document.getElementById(`textarea-${postId}`).focus();
}

async function saveEdit(postId) {
    const textarea = document.getElementById(`textarea-${postId}`);
    const newText = textarea.value.trim();
    
    if (!newText) {
        showToast('Text cannot be empty');
        return;
    }
    
    try {
        const response = await fetch(`http://127.0.0.1:5000/edit/${postId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ text: newText })
        });
        
        if (response.ok) {
            showToast('Post updated successfully!');
            await loadPosts(); // Refresh posts to show updated sentiment
            loadAnalytics(); // 🔥 update chart
        } else {
            showToast('Error updating post');
        }
    } catch (error) {
        console.error('Failed to update post:', error);
        showToast('Error updating post');
    }
}

function cancelEdit(postId) {
    document.getElementById(`content-${postId}`).style.display = 'block';
    document.getElementById(`edit-${postId}`).style.display = 'none';
}

// Confirm delete function
function confirmDelete(postId, buttonElement) {
    // Show confirmation dialog
    const confirmed = confirm('Are you sure you want to delete this post?');
    
    if (confirmed) {
        // Update button to show loading state (make visible)
        buttonElement.innerHTML = '⏳ Deleting...';
        buttonElement.disabled = true;
        buttonElement.style.opacity = '1';
        buttonElement.style.color = '#333';
        buttonElement.style.fontWeight = 'bold';
        
        // Call delete function
        deletePost(postId, buttonElement);
    }
}

// Delete post function
async function deletePost(postId, buttonElement) {
    try {
        const response = await fetch(`http://127.0.0.1:5000/delete/${postId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            // Show success state
            buttonElement.innerHTML = '✅ Deleted';
            buttonElement.style.background = 'transparent';
            buttonElement.style.color = '#28a745';
            
            // Show toast and refresh
            showToast('Post deleted successfully!');
            
            // Wait a moment then refresh
            setTimeout(async () => {
                await loadPosts(); // Refresh posts
                loadAnalytics(); // 🔥 update chart
            }, 500);
        } else {
            // Show error state
            buttonElement.innerHTML = '❌ Error';
            buttonElement.style.background = 'transparent';
            buttonElement.style.color = '#dc3545';
            showToast('Error deleting post');
            
            // Reset button after delay
            setTimeout(() => {
                buttonElement.innerHTML = '🗑️ Delete';
                buttonElement.disabled = false;
                buttonElement.style.opacity = '0.6';
                buttonElement.style.color = '#666';
                buttonElement.style.background = 'transparent';
            }, 2000);
        }
    } catch (error) {
        console.error('Failed to delete post:', error);
        
        // Show error state
        buttonElement.innerHTML = '❌ Error';
        buttonElement.style.background = 'transparent';
        buttonElement.style.color = '#dc3545';
        showToast('Error deleting post');
        
        // Reset button after delay
        setTimeout(() => {
            buttonElement.innerHTML = '🗑️ Delete';
            buttonElement.disabled = false;
            buttonElement.style.opacity = '0.6';
            buttonElement.style.color = '#666';
            buttonElement.style.background = 'transparent';
        }, 2000);
    }
}

// Interactive suggestion functions
function handleSuggestionClick(postId) {
    // Add a subtle animation when clicking the suggestion
    const suggestion = document.querySelector(`#content-${postId} .suggestion`);
    if (suggestion) {
        suggestion.style.transform = 'scale(0.98)';
        setTimeout(() => {
            suggestion.style.transform = '';
        }, 150);
    }
}

function markHelpful(postId, event) {
    event.stopPropagation();
    
    // Show feedback
    showToast('Thanks for your feedback! 🙏');
    
    // Hide the suggestion after marking as helpful
    const suggestion = document.querySelector(`#content-${postId} .suggestion`);
    if (suggestion) {
        suggestion.style.opacity = '0';
        suggestion.style.transform = 'translateX(20px)';
        setTimeout(() => {
            suggestion.style.display = 'none';
        }, 300);
    }
}

function dismissSuggestion(postId, event) {
    event.stopPropagation();
    
    // Show feedback
    showToast('Suggestion dismissed 👁️');
    
    // Hide the suggestion with animation
    const suggestion = document.querySelector(`#content-${postId} .suggestion`);
    if (suggestion) {
        suggestion.style.opacity = '0';
        suggestion.style.transform = 'translateX(-20px)';
        setTimeout(() => {
            suggestion.style.display = 'none';
        }, 300);
    }
}

// Global chart variable
let sentimentChart;
let allPosts = []; // Store all posts for filtering

// JavaScript for Dashboard
async function loadAnalytics() {
    const response = await fetch("http://127.0.0.1:5000/analytics");
    const data = await response.json();

    document.getElementById("totalPosts").innerText = data.total;

    const chartData = [
        data.sentiment.Positive,
        data.sentiment.Negative,
        data.sentiment.Neutral
    ];

    const ctx = document.getElementById("sentimentChart").getContext("2d");

    // 👉 If chart already exists → update it
    if (sentimentChart) {
        sentimentChart.data.datasets[0].data = chartData;
        sentimentChart.update();
    } else {
        // 👉 Create chart first time
        sentimentChart = new Chart(ctx, {
            type: "bar",
            data: {
                labels: ["Positive 😊", "Negative 😡", "Neutral 😐"],
                datasets: [{
                    label: "Post Count",
                    data: chartData,
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(239, 68, 68, 0.8)', 
                        'rgba(156, 163, 175, 0.8)'
                    ],
                    borderColor: [
                        'rgba(34, 197, 94, 1)',
                        'rgba(239, 68, 68, 1)',
                        'rgba(156, 163, 175, 1)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false,
                }]
            },
            options: {
                responsive: true,
                animation: {
                    duration: 1500,
                    easing: 'easeInOutQuart',
                    delay: (context) => {
                        let delay = 0;
                        if (context.type === 'data' && context.mode === 'default') {
                            delay = context.dataIndex * 200 + context.datasetIndex * 100;
                        }
                        return delay;
                    },
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            font: {
                                size: 10,
                                weight: '500'
                            },
                            color: '#666'
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)',
                            drawBorder: false
                        }
                    },
                    x: {
                        ticks: {
                            font: {
                                size: 11,
                                weight: '600'
                            },
                            color: '#333'
                        },
                        grid: {
                            display: false,
                            drawBorder: false
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleFont: {
                            size: 12,
                            weight: 'bold'
                        },
                        bodyFont: {
                            size: 11
                        },
                        padding: 8,
                        cornerRadius: 6,
                        displayColors: true,
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed.y !== null) {
                                    label += context.parsed.y + ' posts';
                                }
                                return label;
                            },
                            afterLabel: function(context) {
                                const total = data.total;
                                const value = context.parsed.y;
                                const percentage = ((value / total) * 100).toFixed(1);
                                return `Percentage: ${percentage}%`;
                            }
                        }
                    }
                },
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                onHover: (event, activeElements) => {
                    event.native.target.style.cursor = activeElements.length > 0 ? 'pointer' : 'default';
                },
                onClick: (event, activeElements) => {
                    if (activeElements.length > 0) {
                        const index = activeElements[0].index;
                        const sentimentLabels = ["Positive", "Negative", "Neutral"];
                        const selectedSentiment = sentimentLabels[index];
                        filterPostsBySentiment(selectedSentiment);
                    } else {
                        // Click outside bars - show all posts
                        loadPosts();
                    }
                }
            }
        });
    }
}

// Filter posts by sentiment
function filterPostsBySentiment(sentiment) {
    const filteredPosts = allPosts.filter(post => post.sentiment.includes(sentiment));
    renderFilteredPosts(filteredPosts, sentiment);
    showSummary(filteredPosts, sentiment);
}

// Render filtered posts
function renderFilteredPosts(posts, sentiment) {
    const feed = document.getElementById("feed");
    feed.innerHTML = "";
    
    if (posts.length === 0) {
        feed.innerHTML = `<p style="text-align: center; color: #666; padding: 20px;">No ${sentiment} posts found</p>`;
        return;
    }

    posts.forEach(post => {
        const postDiv = document.createElement("div");
        postDiv.className = "post";
        
        // Add sentiment class
        if (post.sentiment.includes("Positive")) {
            postDiv.classList.add("positive");
        } else if (post.sentiment.includes("Negative")) {
            postDiv.classList.add("negative");
        } else {
            postDiv.classList.add("neutral");
        }

        postDiv.innerHTML = `
            <div style="position: relative;">
                <div class="post-content" id="content-${post.id}">
                    <p>${post.text}</p>
                    <p><strong>${post.sentiment}</strong></p>
                    ${post.suggestion ? `<p class="suggestion">${post.suggestion}</p>` : ""}
                </div>
                <div class="post-actions">
                    <button onclick="enableEdit(${post.id})" 
                            class="edit-btn" 
                            data-post-id="${post.id}">
                        ✏️ Edit
                    </button>
                    <button onclick="confirmDelete(${post.id}, this)" 
                            class="delete-btn" 
                            data-post-id="${post.id}">
                        🗑️ Delete
                    </button>
                </div>
            </div>
        `;
        
        feed.appendChild(postDiv);
    });
}

// Show summary of filtered posts
function showSummary(posts, sentiment) {
    const summaryDiv = document.createElement("div");
    summaryDiv.className = "summary-box";
    summaryDiv.style.cssText = `
        margin: 20px 0;
        padding: 15px;
        background: linear-gradient(135deg, #f8f9fa, #e9ecef);
        border-left: 5px solid #007bff;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    `;
    
    const totalChars = posts.reduce((sum, post) => sum + post.text.length, 0);
    const avgChars = posts.length > 0 ? (totalChars / posts.length).toFixed(1) : 0;
    const suggestions = posts.filter(post => post.suggestion).length;
    
    summaryDiv.innerHTML = `
        <h3 style="margin: 0 0 10px 0; color: #333;">${sentiment} Posts Summary</h3>
        <p style="margin: 5px 0; color: #666;"><strong>Total Posts:</strong> ${posts.length}</p>
        <p style="margin: 5px 0; color: #666;"><strong>Average Length:</strong> ${avgChars} characters</p>
        <p style="margin: 5px 0; color: #666;"><strong>With Suggestions:</strong> ${suggestions}</p>
        <button onclick="loadPosts()" style="margin-top: 10px; padding: 8px 16px; background: #007bff; color: white; border: none; border-radius: 20px; cursor: pointer;">Show All Posts</button>
    `;
    
    const feed = document.getElementById("feed");
    feed.insertBefore(summaryDiv, feed.firstChild);
}

// Load initial data when page loads
document.addEventListener('DOMContentLoaded', loadPosts);

// Chat functions with typing animation
async function sendMessage() {
    const input = document.getElementById("chatInput");
    const message = input.value;

    if (!message.trim()) return;

    const chatBox = document.getElementById("chatBox");

    chatBox.innerHTML += `<p><strong>You:</strong> ${message}</p>`;

    // 👇 typing indicator
    const typingId = "typing";
    chatBox.innerHTML += `<p id="${typingId}"><em>Bot is typing...</em></p>`;

    chatBox.scrollTop = chatBox.scrollHeight;

    const response = await fetch("http://127.0.0.1:5000/chat", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ message })
    });

    const data = await response.json();

    // remove typing text
    document.getElementById(typingId).remove();

    chatBox.innerHTML += `<p><strong>Bot:</strong> ${data.reply}</p>`;

    // 🔥 Text-to-speech for bot reply
    speak(data.reply);

    input.value = "";
    chatBox.scrollTop = chatBox.scrollHeight;
}

// Voice recognition function
function startVoice() {
    // Check browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        alert("Speech recognition is not supported in your browser. Please use Chrome, Edge, or Safari.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true; // Enable interim results for real-time feedback
    recognition.maxAlternatives = 1;

    recognition.onstart = function() {
        console.log("Voice recognition started");
        const voiceBtn = document.querySelector('button[onclick="startVoice()"]');
        if (voiceBtn) {
            voiceBtn.textContent = "🎤 Listening...";
            voiceBtn.style.background = "linear-gradient(135deg, #dc3545, #c82333)";
        }
        
        // Show listening indicator in chat
        const chatBox = document.getElementById("chatBox");
        chatBox.innerHTML += `<p id="listeningIndicator" style="color: #28a745; font-style: italic;">🎤 Listening... Speak clearly into your microphone!</p>`;
        chatBox.scrollTop = chatBox.scrollHeight;
    };

    recognition.onresult = function(event) {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        console.log("Interim:", interimTranscript);
        console.log("Final:", finalTranscript);

        // Show interim results in input field
        const inputField = document.getElementById("chatInput");
        if (finalTranscript) {
            inputField.value = finalTranscript;
        } else if (interimTranscript) {
            inputField.value = interimTranscript;
        }

        // Remove listening indicator
        const listeningIndicator = document.getElementById("listeningIndicator");
        if (listeningIndicator) {
            listeningIndicator.remove();
        }

        // Only auto-send if we have final transcript
        if (finalTranscript) {
            console.log("Recognized text:", finalTranscript);
            // Auto send message
            sendMessage();
        }
    };

    recognition.onerror = function(event) {
        console.error("Speech recognition error:", event.error);
        
        let errorMessage = "Voice recognition error. ";
        
        switch(event.error) {
            case 'no-speech':
                errorMessage += "No speech detected. \n\nTroubleshooting:\n1. Check if your microphone is working in other apps\n2. Ensure microphone is not muted\n3. Speak louder and closer to the microphone\n4. Check browser microphone permissions\n5. Try refreshing the page";
                break;
            case 'audio-capture':
                errorMessage += "No microphone found. Please check your microphone settings and ensure a microphone is connected.";
                break;
            case 'not-allowed':
                errorMessage += "Microphone permission denied. \n\nTo fix:\n1. Click the lock icon in your browser address bar\n2. Allow microphone access\n3. Refresh the page";
                break;
            case 'network':
                errorMessage += "Network error. Please check your internet connection.";
                break;
            default:
                errorMessage += "Error: " + event.error + ". Please try again.";
        }
        
        alert(errorMessage);
        
        // Remove listening indicator
        const listeningIndicator = document.getElementById("listeningIndicator");
        if (listeningIndicator) {
            listeningIndicator.remove();
        }
        
        // Reset button
        const voiceBtn = document.querySelector('button[onclick="startVoice()"]');
        if (voiceBtn) {
            voiceBtn.textContent = "🎤 Speak";
            voiceBtn.style.background = "linear-gradient(135deg, #28a745, #20c997)";
        }
    };

    recognition.onend = function() {
        console.log("Voice recognition ended");
        const voiceBtn = document.querySelector('button[onclick="startVoice()"]');
        if (voiceBtn) {
            voiceBtn.textContent = "🎤 Speak";
            voiceBtn.style.background = "linear-gradient(135deg, #28a745, #20c997)";
        }
        
        // Remove listening indicator if still there
        const listeningIndicator = document.getElementById("listeningIndicator");
        if (listeningIndicator) {
            listeningIndicator.remove();
        }
    };

    try {
        recognition.start();
    } catch (error) {
        console.error("Failed to start recognition:", error);
        alert("Failed to start voice recognition: " + error.message);
    }
}

// Test microphone function
async function testMicrophone() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        alert("✅ Microphone is working! You can now use voice recognition.");
        stream.getTracks().forEach(track => track.stop());
    } catch (error) {
        alert("❌ Microphone test failed: " + error.message + "\n\nPlease check your microphone settings and permissions.");
    }
}

// Text-to-speech function
function speak(text) {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;
    window.speechSynthesis.speak(speech);
}

// Load chat history
async function loadChatHistory() {
    const res = await fetch("http://127.0.0.1:5000/chat-history");
    const chats = await res.json();

    const chatBox = document.getElementById("chatBox");
    chatBox.innerHTML = "";

    chats.forEach(chat => {
        chatBox.innerHTML += `<p><strong>You:</strong> ${chat.message}</p>`;
        chatBox.innerHTML += `<p><strong>Bot:</strong> ${chat.reply}</p>`;
    });
    
    // Don't speak historical messages - only new ones
}

// Load dashboard
window.onload = () => {
    loadPosts();
    loadAnalytics();
    loadChatHistory();
    
    // Optional: Auto-refresh every 5 seconds for live monitoring
    setInterval(loadAnalytics, 5000); // every 5 sec
};
