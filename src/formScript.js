'use strict';

const searchForm = document.getElementById('search-form');
const artistInput = document.getElementById('artist');
const searchButton = searchForm.querySelector('button[type="submit"]');
const randomButton = document.getElementById('random-button');
const resultList = document.getElementById('autocomplete-results');
const errorMessage = document.getElementById('search-error');
const result = document.getElementById('artist-result');
let autocompleteTimer;
// Stays undefined until the artist data has loaded.
let search;

function hideSuggestions() {
    clearTimeout(autocompleteTimer);
    resultList.replaceChildren();
    resultList.classList.add('hidden');
}

function setError(message = '') {
    errorMessage.textContent = message;
    errorMessage.classList.toggle('hidden', !message);
}

function clearResult() {
    hideSuggestions();
    setError();
    result.classList.add('hidden');
    document.getElementById('tracks').replaceChildren();
}

// Returns the stored name of the artist shown, or null if there is no result.
function showArtist(name) {
    clearResult();
    const data = search.find(name);
    if (!data) {
        setError('Artist not found or is not connected to Kendrick Lamar');
        return null;
    }
    artistInput.value = data.artist;
    displayDegreeOfSeparation(data, data.artist);
    return data.artist;
}

function addressedArtist() {
    return new URLSearchParams(location.search).get('artist');
}

function artistAddress(artist) {
    return `?${new URLSearchParams({ artist })}`;
}

function searchArtist(name) {
    const artist = showArtist(name);
    const address = artist === null ? '/' : artistAddress(artist);
    if (address !== (location.search || '/')) history.pushState(null, '', address);
}

function showAddress() {
    const name = addressedArtist();
    if (!name) {
        clearResult();
        artistInput.value = '';
        return;
    }
    artistInput.value = name;
    const artist = showArtist(name);
    if (artist !== null) history.replaceState(null, '', artistAddress(artist));
}

async function loadArtists() {
    try {
        const response = await fetch('paths.json');
        if (!response.ok) throw new Error('paths.json was not served');
        search = createSearch(await response.json());
    } catch {
        setError('Unable to load artist data. Please reload the page.');
        return;
    }
    searchButton.disabled = false;
    randomButton.disabled = false;
    // At the home address, keep whatever has been typed while waiting.
    if (addressedArtist()) showAddress();
}

searchForm.addEventListener('submit', event => {
    event.preventDefault();
    const artist = artistInput.value.trim();
    if (search && artist) searchArtist(artist);
});

randomButton.addEventListener('click', () => {
    if (search) searchArtist(search.random());
});

window.addEventListener('popstate', () => {
    if (search) showAddress();
});

artistInput.addEventListener('input', () => {
    hideSuggestions();
    const inputValue = artistInput.value.trim();
    if (inputValue.length < 2 || inputValue.length > 100) return;

    autocompleteTimer = setTimeout(() => {
        const names = search?.autocomplete(inputValue) ?? [];
        resultList.replaceChildren(...names.map(name => {
            const item = document.createElement('button');
            item.type = 'button';
            item.textContent = name;
            item.className = 'block w-full p-2 text-left hover:bg-neutral-900';
            item.addEventListener('click', () => {
                artistInput.value = name;
                hideSuggestions();
                artistInput.focus();
            });
            return item;
        }));
        resultList.classList.toggle('hidden', names.length === 0);
    }, 200);
});

document.addEventListener('click', event => {
    if (event.target !== artistInput && !resultList.contains(event.target)) hideSuggestions();
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideSuggestions();
    if (event.key === 'ArrowDown' && event.target === artistInput) {
        event.preventDefault();
        resultList.firstElementChild?.focus();
    }
});

function displayDegreeOfSeparation(data, artistName) {
    document.getElementById('degree-of-separation').textContent = String(data.degree);
    document.getElementById('degree-label').textContent = data.degree === 1 ? 'degree' : 'degrees';
    document.getElementById('searched-artist-name').textContent = artistName;
    document.getElementById('connection-heading').hidden = data.degree === 0;

    const tracks = document.getElementById('tracks');
    let previous = 'Kendrick Lamar';
    tracks.replaceChildren(...data.path.map(({ artist, track }) => {
        const connection = document.createElement('section');
        connection.className = 'connection';
        const heading = document.createElement('h3');
        heading.textContent = `${previous} / ${artist}`;
        previous = artist;
        const title = document.createElement('p');
        title.textContent = track.name;
        connection.append(heading, title);

        if (/^[A-Za-z0-9]{22}$/.test(track.spotifyId)) {
            const frame = document.createElement('iframe');
            frame.loading = 'lazy';
            frame.width = '640';
            frame.height = '152';
            frame.src = `https://open.spotify.com/embed/track/${track.spotifyId}?theme=0`;
            frame.className = 'spotify-embed';
            frame.allow = 'encrypted-media; fullscreen; picture-in-picture';
            frame.title = track.name;
            frame.referrerPolicy = 'no-referrer';
            frame.sandbox = 'allow-forms allow-popups allow-presentation allow-same-origin allow-scripts';
            connection.append(frame);
        }
        return connection;
    }));
    result.classList.remove('hidden');
}

searchButton.disabled = true;
randomButton.disabled = true;
loadArtists();
