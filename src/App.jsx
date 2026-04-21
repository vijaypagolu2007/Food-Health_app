import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Clock, CloudRain, Flame, Activity, DollarSign, ArrowRight, CheckCircle2, Zap, Utensils, ShoppingBag, LogOut, Key } from 'lucide-react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, signInWithPopup } from 'firebase/auth';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';

export default function App() {
  const [energy, setEnergy] = useState(50);
  const [budget, setBudget] = useState(20);
  const [craving, setCraving] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState(null);

  // Firebase Auth State
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      setAuthError(error.message);
    }
    setAuthLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error.message);
    }
    setAuthLoading(false);
  };

  const acceptRecommendation = async (rec) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'habit-logs'), {
        uid: user.uid,
        email: user.email,
        choiceTitle: rec.title,
        type: rec.type,
        state: {
          energy: energy,
          budget: budget,
          location: contextData.location,
          weather: contextData.weather
        },
        timestamp: serverTimestamp()
      });
      alert(`Choice Logged to Firebase Database!\n\nYou chose: ${rec.title}`);
    } catch (error) {
      console.error("Error writing document: ", error);
      alert("Error saving to database!");
    }
  };

  // Live Context Sensors (Actual Live Data!)
  const [contextData, setContextData] = useState({
    time: 'Loading...',
    location: 'Acquiring GPS...',
    weather: 'Checking sky...',
  });

  useEffect(() => {
    // 1. Live Time Sensor
    const timer = setInterval(() => {
      setContextData(prev => ({
        ...prev,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }));
    }, 1000);

    // Initial time set
    setContextData(prev => ({
      ...prev,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

    // 2. Real-time GPS Location & Weather
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          // Free Reverse Geocoding (Lat/Lon -> City Name)
          const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const geoData = await geoRes.json();
          const city = geoData.address.city || geoData.address.town || geoData.address.village || 'Your Area';

          // Free Weather API (Open-Meteo)
          const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
          const weatherData = await weatherRes.json();
          
          // Map standard WMO weather codes to readable text
          const code = weatherData.current_weather.weathercode;
          let weatherDesc = 'Clear';
          if (code > 0 && code <= 3) weatherDesc = 'Cloudy'; // 1-3
          if (code >= 51 && code <= 67) weatherDesc = 'Raining'; 
          if (code >= 71 && code <= 77) weatherDesc = 'Snowing';
          if (code >= 95) weatherDesc = 'Storming';

          setContextData(prev => ({
            ...prev,
            location: `${city} (LIVE)`,
            weather: `${weatherDesc} (${weatherData.current_weather.temperature}°C)`
          }));
        } catch (error) {
          setContextData(prev => ({ ...prev, location: 'GPS Locked', weather: 'Weather offline' }));
        }
      }, (err) => {
        setContextData(prev => ({ ...prev, location: 'Access Denied', weather: 'Unknown' }));
      });
    }

    return () => clearInterval(timer);
  }, []);

  const getRecommendations = async () => {
    setIsLoading(true);
    setRecommendations(null);

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();
    if (!apiKey) {
      alert("Uh oh! The Gemini API Key is missing. Please provide it in the chat so I can add it to your .env.local file!");
      setIsLoading(false);
      return;
    }

    try {
      const prompt = `
You are a context-aware nutrition and habit-building assistant. 
The user is requesting a meal recommendation based on the following real-time data:
- Energy Level (0-100): ${energy} (0 is completely exhausted, 100 is highly energetic)
- Target Budget: $${budget}
- Current Craving/Thought: "${craving || 'I am hungry'}"
- Current Time: ${contextData.time}
- Weather: ${contextData.weather}

Based on this context, provide exactly 3 options in JSON format:
1. A zero-effort delivery or takeout option.
2. A low-effort quick assembly option using common pantry items.
3. A medium-effort cooking option.

Return ONLY a valid JSON object with a single root key called "options" containing the array of 3 objects with these exact keys:
{
  "options": [
    {
      "id": 1,
      "type": "string (e.g. Delivery, Pantry, Cooking)",
      "title": "string (Name of the meal)",
      "source": "string (e.g. Local Restaurant or Your Fridge)",
      "price": "string (Just the number, e.g. 15.50)",
      "time": "string (e.g. 25 min)",
      "healthScore": "string (e.g. 92%)",
      "reason": "string (Explain WHY this fits their specific energy, budget, and weather context using behavioral nudge psychology)",
      "badgeText": "string (e.g. Optimal Match)",
      "badge": "string (use either 'badge-success' or 'badge-warning')"
    }
  ]
}
`;

      console.log("Token check:", apiKey ? "Loaded successfully" : "Missing");

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            response_mime_type: "application/json"
          }
        })
      });

      const data = await response.json();
      
      if (data.error) {
         throw new Error(data.error.message);
      }

      if (data.candidates && data.candidates[0].content.parts[0].text) {
        const rawJson = data.candidates[0].content.parts[0].text;
        const parsed = JSON.parse(rawJson);
        setRecommendations(parsed.options || parsed);
      } else {
        throw new Error("Invalid response architecture from Gemini");
      }
    } catch (error) {
      console.error(error);
      alert(`API Error: ${error.message}`);
    }

    setIsLoading(false);
  };

  const acceptRecommendation = async (rec) => {
    try {
      if (!user) return;
      await addDoc(collection(db, "users", user.uid, "foodLogs"), {
        title: rec.title,
        price: rec.price,
        type: rec.type,
        healthScore: rec.healthScore,
        aiNudge: rec.reason,
        loggedAt: serverTimestamp(),
        contextSnapshot: {
          weather: contextData.weather,
          time: contextData.time,
          energyLevel: energy,
          budgetCap: budget
        }
      });
      alert(`Success! "${rec.title}" has been logged to your database!`);
    } catch (error) {
      console.error("Database connection error:", error);
      alert("Could not log food. Make sure permissions are correct.");
    }
  };

  // If not logged in, show login screen
  if (authLoading) return <div className="text-center mt-4">Loading Auth...</div>;
  if (!user) {
    return (
      <div className="animate-fade-in flex flex-col gap-4" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <div className="glass-panel" style={{ maxWidth: '400px', width: '100%' }}>
          <div className="text-center">
            <h1 style={{ fontSize: '2rem' }}>ContextCrave</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>{isSignUp ? 'Create your account' : 'Welcome back'}</p>
          </div>
          
          <form onSubmit={handleAuth} className="grid gap-4">
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Email</label>
              <input 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="you@example.com" 
                required 
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Password</label>
              <input 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                placeholder="••••••" 
                required 
                minLength="6"
              />
            </div>
            
            {authError && <div style={{ color: 'var(--accent-danger)', fontSize: '0.9rem', textAlign: 'center' }}>{authError}</div>}
            
            <button type="submit" className="btn-primary" disabled={authLoading}>
              {authLoading ? 'Loading...' : (isSignUp ? 'Sign Up' : 'Sign In')}
            </button>

            <div className="flex items-center justify-center my-2 gap-4">
              <hr style={{ flex: 1, borderColor: 'var(--border-color)' }} />
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>or</span>
              <hr style={{ flex: 1, borderColor: 'var(--border-color)' }} />
            </div>

            <button 
              type="button" 
              className="btn-secondary flex justify-center items-center gap-2" 
              onClick={handleGoogleSignIn}
              disabled={authLoading}
              style={{ background: 'var(--bg-card)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Sign in with Google
            </button>
          </form>

          <div className="text-center mt-4">
            <button 
              onClick={() => { setIsSignUp(!isSignUp); setAuthError(''); }} 
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', textDecoration: 'underline' }}
            >
              {isSignUp ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in flex flex-col gap-4">
      {/* Header section */}
      <div className="flex justify-between" style={{ alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '0' }}>ContextCrave</h1>
          <p style={{ color: 'var(--text-muted)' }}>The AI co-pilot for {user.email}</p>
        </div>
        <button onClick={() => signOut(auth)} className="btn-secondary flex gap-2" style={{ padding: '0.5rem 1rem' }}>
          <LogOut size={16} /> Logout
        </button>
      </div>

      {/* Live Context Dashboard */}
      <div className="glass-panel">
        <h3 className="flex gap-2"><Activity size={20} /> Live Context Sensors</h3>
        <div className="grid grid-2 mt-4">
          <div className="context-pill"><Clock size={18} color="var(--accent-secondary)" /> {contextData.time}</div>
          <div className="context-pill"><MapPin size={18} color="var(--accent-danger)" /> {contextData.location}</div>
          <div className="context-pill"><CloudRain size={18} color="var(--accent-secondary)" /> {contextData.weather}</div>
          <div className="context-pill"><Flame size={18} color="var(--accent-warning)" /> Stress: Moderate</div>
        </div>
      </div>

      {/* Input Section */}
      <div className="glass-panel grid gap-4">
        <h3>How are you feeling right now?</h3>
        
        <div>
          <div className="flex justify-between mb-4">
            <label className="flex gap-2"><Zap size={18}/> Energy Level: {energy}%</label>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {energy < 30 ? 'Exhausted' : energy > 70 ? 'Ready to cook' : 'Average'}
            </span>
          </div>
          <input 
            type="range" 
            min="0" max="100" 
            value={energy} 
            onChange={(e) => setEnergy(e.target.value)}
          />
        </div>

        <div>
          <div className="flex justify-between mb-4">
            <label className="flex gap-2"><DollarSign size={18}/> Target Budget: ${budget}</label>
          </div>
          <input 
            type="range" 
            min="5" max="50" 
            value={budget} 
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>

        <div>
          <label className="flex gap-2 mb-4">What are you craving? (Text/Voice)</label>
          <input 
            type="text" 
            placeholder="e.g. 'I'm tired and want a massive burger'" 
            value={craving}
            onChange={(e) => setCraving(e.target.value)}
          />
        </div>

        <button 
          className="btn-primary mt-4" 
          onClick={getRecommendations}
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex gap-2">Analyzing Context...</span>
          ) : (
            <span className="flex gap-2">Get Smart Recommendations <ArrowRight size={20} /></span>
          )}
        </button>
      </div>

      {/* Results Section */}
      <AnimatePresence>
        {recommendations && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid gap-4 mt-4"
          >
            <h2>Contextual Nudges</h2>
            {recommendations.map((rec) => (
              <div key={rec.id} className="recommendation-card grid gap-2">
                <div className="rec-header">
                  <div className="flex gap-2 flex-col" style={{ alignItems: 'flex-start' }}>
                    <span className={`badge ${rec.badge}`}>{rec.badgeText}</span>
                    <h3 style={{ margin: 0, color: 'white' }}>{rec.title}</h3>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{rec.type} • {rec.source}</span>
                  </div>
                  <div className="price-tag">${rec.price}</div>
                </div>
                
                <div className="flex gap-4 mt-4 mb-4" style={{ color: 'var(--text-muted)' }}>
                  <span className="flex gap-2" style={{ fontSize: '0.9rem' }}><Clock size={16} /> {rec.time}</span>
                  <span className="flex gap-2" style={{ fontSize: '0.9rem', color: 'var(--accent-success)' }}>
                    <Activity size={16} /> Health Match: {rec.healthScore}
                  </span>
                </div>

                <div 
                  style={{ 
                    padding: '1rem', 
                    background: 'rgba(139, 92, 246, 0.1)', 
                    borderLeft: '4px solid var(--accent-primary)',
                    borderRadius: '8px',
                    fontSize: '0.95rem'
                  }}
                >
                  <strong>AI Nudge:</strong> {rec.reason}
                </div>

                <button 
                  className="btn-secondary w-full mt-4" 
                  style={{ background: 'var(--bg-card)' }}
                  onClick={() => acceptRecommendation(rec)}
                >
                  Accept Choice & Log to DB
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
