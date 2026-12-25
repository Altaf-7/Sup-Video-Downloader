const videoList = document.getElementById('videoDisplayDemo');

function showMessage(text){
    const p = document.createElement('p');
    p.textContent = text;
    videoList.append(p);
}

function findVideoInPage() {
    const videos = document.querySelectorAll('video');
    const title = (document.title || 'video').replace(/[^a-zA-Z0-9]/g, '_');

    const formatDuration = (sec) => {
        if(!sec || !isFinite(sec)) return '';
        const m = Math.floor(sec/60);
        const s = Math.floor(sec%60).toString().padStart(2,'0');
        return `${m}:${s}`;
    };

    return Array.from(videos)
        .map((video,index) => {
            const source = video.querySelector('source');
            const src = video.currentSrc || video.src || (source ? source.src : '');
            if(!src) return null;

            return {
                src,
                poster: video.poster || '',
                duration: formatDuration(video.duration),
                resolution: video.videoWidth ? `${video.videoWidth}x${video.videoHeight}` : '',
                filename: `${title}_video_${index+1}.mp4`
            };
        })
        .filter(Boolean);
}

function createVideoCard({src, poster, duration, resolution, filename}) {
    const card = document.createElement('div');
    card.className = 'videoCard';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'thumbWrap';

    const preview = document.createElement('video');
    preview.src = src;
    if(poster) preview.poster = poster;
    preview.muted = true;
    preview.playsInline = true;
    preview.preload = 'metadata';

    card.addEventListener('mouseenter', () => preview.play().catch(() => {}));
    card.addEventListener('mouseleave', () => {
        preview.pause();
        preview.currentTime = 0;
    });

    thumbWrap.appendChild(preview);

    if(duration) {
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

    if(src.startsWith('blob:')) {
        btn.textContent = 'Stream (blob)';
        btn.disabled = true;
        btn.title = 'MSE/blob streams cannot be downloaded directly.';
    }
    else{
        btn.textContent = 'Download';
        btn.addEventListener('click', () => {
            chrome.downloads.download({url:src, filename});
            btn.textContent = 'Saved \u2713'; // \u2713 is ✓ sign
            setTimeout(() => (btn.textContent = 'Download'), 1500);
        });
    }

    info.append(nameE1, metaE1, btn);
    card.append(thumbWrap, info);
    return card;
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});

        if(!tab?.id || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('edge://')) {
            showMessage('Cannot Scan this page.');
            return;
        }

        const [{ result: videos }] = await chrome.scripting.executeScript({
            target: {tabId: tab.id},
            func: findVideoInPage
        });

        if(!videos || videos.length===0) {
            showMessage('No videos found in this tab.');
            return;
        }

        document.getElementById('videoCount').textContent = videos.length;

        videos.forEach( (video) => {
            const videoItem = createVideoCard(video);
            videoList.appendChild(videoItem);
        });
    }
    catch(err) {
        showMessage('Failed to scan this tab.')
        console.error(err);
    }
});