const videoList = document.getElementById('videoDisplayDemo');

function showMessage(text){
    const p = document.createElement('p');
    p.textContent = text;
    videoList.append(p);
}

function findVideoInPage() {
    const videos = document.querySelectorAll('video');
    const title = (document.title || 'video').replace(/[^a-zA-Z0-9]/g, '_');

    return Array.from(videos)
        .map((video,index) => {
            const source = video.querySelector('source');
            const src = video.currentSrc || video.src || (source ? source.src : '');

            if(!src) return null;

            return {
                src,
                filename: `${title}_video_${index+1}.mp4`
            };
        })
        .filter(Boolean);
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

        videos.forEach( ({src, filename}) => {
            const videoItem = document.createElement('div');
            videoItem.classList.add('videoItem');

            const nameE1 = document.createElement('p');
            nameE1.textContent = filename;
            nameE1.title = src;

            const btn = document.createElement('button');
            if(src.startsWith('blob:')){
                btn.textContent = 'Stream (blob)';
                btn.disabled = true;
                btn.title = 'MSE/blob streams cannot be downloaded directly.';
            }
            else{
                btn.textContent = 'Download';
                btn.addEventListener('click', () => {
                    chrome.downloads.download({url:src, filename});
                });
            }

            videoItem.append(nameE1,btn);
            videoList.appendChild(videoItem);
        });
    }
    catch(err) {
        showMessage('Failed to scan this tab.')
        console.error(err);
    }
});