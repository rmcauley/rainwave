import { $l } from '../../../language';

import './playlistHeader.css';
function playlistHeaderTemplate() {
  const v1 = document.createElement('div');
  v1.setAttribute('id', `playlist-header`);
  const v2 = document.createElement('a');
  v2.appendChild(document.createTextNode($l('Albums')));
  v2.href = `#!/album`;
  v2.className = 'playlist-header-tab';
  v1.appendChild(v2);
  const v3 = document.createElement('a');
  v3.appendChild(document.createTextNode($l('Artists')));
  v3.href = `#!/artist`;
  v3.className = 'playlist-header-tab';
  v1.appendChild(v3);
  const v4 = document.createElement('a');
  v4.appendChild(document.createTextNode($l('Groups')));
  v4.href = `#!/group`;
  v4.className = 'playlist-header-tab';
  v1.appendChild(v4);
  const v5 = document.createElement('a');
  v5.appendChild(document.createTextNode($l('RequestLine')));
  v5.href = `#!/request_line`;
  v5.className = 'playlist-header-tab';
  v1.appendChild(v5);
  return { $root: v1, albumTab: v2, artistTab: v3, groupTab: v4, requestLineTab: v5 };
}
export { playlistHeaderTemplate };
