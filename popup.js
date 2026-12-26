const videoList = document.getElementById('videoDisplayDemo');

function showMessage(text) {
    const p = document.createElement('p');
    p.textContent = text;
    videoList.append(p);
}

function findVideoInPage() {
    const videos = document.querySelectorAll('video');
    const rawTitle = (document.title || 'video').replace(/[^\w\u00C0-\u024F-]+/g, '_').replace(/^_+|_+$/g, '');
    const title = rawTitle || 'video';
    const seen = new Set();

    const formatDuration = (sec) => {
        if (!sec || !isFinite(sec)) return '';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return Array.from(videos)
        .map((video, index) => {
            const source = video.querySelector('source');
            const src = video.currentSrc || video.src || (source ? source.src : '');
            if (!src || seen.has(src)) return null;
            seen.add(src);

            const extMatch = src.split('?')[0].match(/\.(mp4|webm|mov|m4v|ogv)$/i);
            const ext = extMatch ? extMatch[1].toLowerCase() : 'mp4';

            return {
                src,
                poster: video.poster || '',
                duration: formatDuration(video.duration),
                resolution: video.videoWidth ? `${video.videoWidth}x${video.videoHeight}` : '',
                filename: `${title}_video_${seen.size}.${ext}`
            };
        })
        .filter(Boolean);
}

function createVideoCard({ src, poster, duration, resolution, filename }) {
    const card = document.createElement('div');
    card.className = 'videoCard';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'thumbWrap';

    if (src.startsWith('blob:')) {
        if (poster) {
            const preview = document.createElement('img');
            preview.src = poster;
            preview.alt = filename;
            thumbWrap.appendChild(preview);
        }
    }
    else {
        const preview = document.createElement('video');
        preview.src = src;
        if (poster) preview.poster = poster;
        preview.muted = true;
        preview.playsInline = true;
        preview.preload = 'metadata';
        card.addEventListener('mouseenter', () => preview.play().catch(() => { }));
        card.addEventListener('mouseleave', () => {
            preview.pause();
            preview.currentTime = 0;
        });
        thumbWrap.appendChild(preview);
    }

    if (duration) {
        const badge = document.createElement('span');
        badge.className = 'durationBadge';
        badge.textContent = duration;
        thumbWrap.appendChild(badge);
    }

    const info = document.createElement('div');
    info.className = 'videoInfo';

    const nameE1 = document.createElement('p');
    nameE1.className = 'videoTitle';
    nameE1.textContent = filename;
    nameE1.title = src;

    const metaE1 = document.createElement('span');
    metaE1.className = 'videoMeta';
    metaE1.textContent = resolution || 'Direct Video';

    const btn = document.createElement('button');
    btn.className = 'downloadBtn';

    if (src.startsWith('blob:')) {
        btn.textContent = 'Stream (blob)';
        btn.disabled = true;
        btn.title = 'MSE/blob streams cannot be downloaded directly.';
    }
    else {
        btn.textContent = 'Download';
        btn.addEventListener('click', () => {
            chrome.downloads.download({ url: src, filename }, (downloadId) => {
                if (chrome.runtime.lastError || !downloadId) {
                    console.error(chrome.runtime.lastError?.message);
                    btn.textContent = 'Failed';
                }
                else {
                    btn.textContent = 'Saved \u2713'; // \u2713 is ✓ sign
                }
                setTimeout(() => (btn.textContent = 'Download'), 1500);
            });
        });
    }

    info.append(nameE1, metaE1, btn);
    card.append(thumbWrap, info);
    return card;
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const url = tab?.url || '';
        const isAllowed = (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file:// '))
            && !url.startsWith('https://chromewebstore.google.com');

        if (!tab?.id || !isAllowed) {
            showMessage('Cannot Scan this page.');
            return;
        }

        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            func: findVideoInPage
        });

        const seen = new Set();
        const videos = results
            .flatMap((r) => r.result || [])
            .filter((v) => !seen.has(v.src) && seen.add(v.src));

        if (videos.length === 0) {
            showMessage('No videos found in this tab.');
            return;
        }

        document.getElementById('videoCount').textContent = videos.length;

        videos.forEach((video) => {
            const videoItem = createVideoCard(video);
            videoList.appendChild(videoItem);
        });
    }
    catch (err) {
        showMessage('Failed to scan this tab.')
        console.error(err);
    }
});