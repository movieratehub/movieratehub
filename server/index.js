const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.static(path.join(__dirname, '../client')));

const OMDB = process.env.OMDB_API_KEY;
const TMDB = process.env.TMDB_API_KEY;

// ✅ Movie search with fuzzy correction
app.get('/api/movie', async (req, res) => {
  const title = req.query.title;
  if (!title) return res.status(400).json({ error: 'Missing movie title' });

  try {
    // --- Step 1: Fuzzy search using TMDb ---
    const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB}&query=${encodeURIComponent(title)}`;
    const tmdbSearch = await fetch(searchUrl);
    const tmdbSearchData = await tmdbSearch.json();

    if (!tmdbSearchData.results || tmdbSearchData.results.length === 0) {
      return res.status(404).json({ error: 'Movie not found' });
    }

    // Use TMDb’s best match title for OMDb lookup
    const bestMatch = tmdbSearchData.results[0];
    const correctedTitle = bestMatch.title;

    // --- Step 2: Fetch OMDb data using corrected title ---
    const omdbUrl = `https://www.omdbapi.com/?t=${encodeURIComponent(correctedTitle)}&apikey=${OMDB}`;
    const omdbResp = await fetch(omdbUrl);
    const omdbData = await omdbResp.json();

    if (omdbData.Response === 'False')
      return res.status(404).json({ error: 'Movie not found in OMDb' });

    // --- Step 3: Ratings extraction ---
    let imdbRating = omdbData.imdbRating && omdbData.imdbRating !== 'N/A' ? Number(omdbData.imdbRating) : null;
    let rottenCriticsRating = null;

    if (omdbData.Ratings && Array.isArray(omdbData.Ratings)) {
      for (const r of omdbData.Ratings) {
        if (r.Source === 'Rotten Tomatoes' && r.Value) {
          rottenCriticsRating = parseInt(r.Value.replace('%', ''));
        }
      }
    }

    // --- Step 4: Get TMDb rating + trailer ---
    const movieId = bestMatch.id;
    const tmdbDetailsUrl = `https://api.themoviedb.org/3/movie/${movieId}?api_key=${TMDB}`;
    const tmdbDetailsResp = await fetch(tmdbDetailsUrl);
    const tmdbDetails = await tmdbDetailsResp.json();
    const tmdbRating = tmdbDetails.vote_average ? Number(tmdbDetails.vote_average.toFixed(1)) : null;

    const tmdbVideosUrl = `https://api.themoviedb.org/3/movie/${movieId}/videos?api_key=${TMDB}`;
    const tmdbVideosResp = await fetch(tmdbVideosUrl);
    const tmdbVideos = await tmdbVideosResp.json();
    let trailerUrl = null;
    if (tmdbVideos.results && tmdbVideos.results.length > 0) {
      const trailer = tmdbVideos.results.find(v => v.type === 'Trailer' && v.site === 'YouTube');
      if (trailer) trailerUrl = `https://www.youtube.com/embed/${trailer.key}`;
    }

    // --- Step 5: Calculate average rating ---
    const ratingsForAvg = [];
    if (imdbRating !== null) ratingsForAvg.push(imdbRating);
    if (rottenCriticsRating !== null) ratingsForAvg.push(rottenCriticsRating / 10);
    if (tmdbRating !== null) ratingsForAvg.push(tmdbRating);
    const averageRating = ratingsForAvg.length
      ? (ratingsForAvg.reduce((a, b) => a + b, 0) / ratingsForAvg.length).toFixed(1)
      : 'N/A';

    // --- Step 6: Send result ---
    res.json({
      title: omdbData.Title,
      year: omdbData.Year,
      genres: omdbData.Genre,
      trailer: trailerUrl || 'N/A',
      ratings: {
        imdb: imdbRating !== null ? imdbRating.toString() : 'N/A',
        rottenTomatoesCritics:
          rottenCriticsRating !== null ? `${rottenCriticsRating}%` : 'N/A',
        tmdb: tmdbRating !== null ? tmdbRating.toString() : 'N/A',
        average: averageRating,
      },
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Failed to fetch movie data' });
  }
});

// ✅ Autocomplete suggestions route
app.get('/api/suggest', async (req, res) => {
  const query = req.query.query;
  if (!query) return res.json([]);

  try {
    const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB}&query=${encodeURIComponent(query)}`;
    const tmdbResp = await fetch(searchUrl);
    const tmdbData = await tmdbResp.json();

    if (!tmdbData.results) return res.json([]);

    // Return top 5 suggestions (title + year)
    const suggestions = tmdbData.results.slice(0, 5).map(m => ({
      title: m.title,
      year: m.release_date ? m.release_date.split('-')[0] : ''
    }));

    res.json(suggestions);
  } catch (error) {
    console.error('Suggestion error:', error);
    res.json([]);
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
