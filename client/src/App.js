import React, { useState } from 'react';
import './App.css';

function App() {
  const [title, setTitle] = useState('');
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState('');

  const fetchMovie = async () => {
    if (!title.trim()) return;

    try {
      const response = await fetch(`http://localhost:3001/api/movie?title=${encodeURIComponent(title)}`);
      const data = await response.json();

      if (data.error) {
        setError(data.error);
        setMovie(null);
      } else {
        setMovie(data);
        setError('');
      }
    } catch (err) {
      setError('Failed to fetch data');
      setMovie(null);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      fetchMovie();
    }
  };

  return (
    <div className="App">
      <h1>🎬 Movie Ratings App</h1>
      <input
        type="text"
        value={title}
        placeholder="Enter movie title..."
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={handleKeyPress}
      />
      <button onClick={fetchMovie}>Search</button>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {movie && (
        <div className="movie-card">
          <h2>
            {movie.title} ({movie.year})
          </h2>
          {movie.poster && movie.poster !== 'N/A' && (
            <img src={movie.poster} alt={`${movie.title} Poster`} />
          )}
          <p><strong>Genres:</strong> {movie.genres}</p>
          <ul>
            <li><strong>IMDb:</strong> {movie.ratings.imdb}</li>
            <li><strong>Rotten Tomatoes (Critics):</strong> {movie.ratings.rottenTomatoesCritics}</li>
            <li><strong>TMDb:</strong> {movie.ratings.tmdb}</li>
            <li><strong>Average Score:</strong> {movie.ratings.average}</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;
