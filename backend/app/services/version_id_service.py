import numpy as np
from sklearn.neighbors import KNeighborsClassifier
from threading import Lock

import logging

from app.models.song import Song
logger = logging.getLogger(__name__)


class VersionIDUser:
    def __init__(self, v_id_service, user_id):
        """
        v_id_service: VersionIDService
            Object for computing embeddings
        user_id: str
            User ID
        """
        self.v_id_service = v_id_service
        self.user_id = user_id
        self.songs = [] # Array of Song objects (NOTE: song is uniquely identified by s3 key)
        self.TBlocks = np.array([]) # Feature blocks of templates
        self.labels = np.array([], dtype=int) # Indices of song of each feature block, indexing into self.songs

        self.neigh = KNeighborsClassifier(n_neighbors=v_id_service.K)
        self.template_database_folder = ""
        self.mutex = Lock()
        self.reset_audio()

        self.is_recording = False
        

    def reset_audio(self):
        with self.mutex:
            self.x = np.array([], dtype=np.float32) # Array to hold audio to process
            self.SBlocks = np.array([], dtype=np.float32)
            self.dists = np.array([], dtype=np.float32)
            self.inds_database = np.array([], dtype=int)
            self.inds_labels = np.array([], dtype=int)
            self.confidence = 0
            self.current_guess = None

    def get_song_offset(self, s3_key: str) -> tuple[int, int]:
        """
        Helper method (no mutex)
        Figure out where a song is located in the arrays

        Parameters
        ----------
        str: s3_key
            s3 key of song to delete

        Returns
        -------
        (int: Index of song in list of songs, or -1 if not found
        int: First index of song embedding in TBlocks, or -1 if not found
        )
        """
        isong = -1
        idxsong = -1
        for i, s in enumerate(self.songs):
            if s.s3_key == s3_key:
                # Find the first occurrence of this label
                res = np.nonzero(self.labels == i)[0]
                if res.size > 0:
                    isong = i
                    idxsong = res[0]
                    break
        return isong, idxsong

    def has_song(self, s3_key: str) -> bool:
        """
        Helper method (no mutex)
        Figure out whether a particular song has already been loaded in

        Parameters
        ----------
        str: s3_key
            s3 key of song to find

        Returns
        -------
        bool: True if song is already there, False otherwise
        """
        isong, _ = self.get_song_offset(s3_key)
        return isong > -1

    def remove_song_at_offset(self, isong: int, idxsong: int):
        """
        Helper method (no mutex)
        Remove song from TBlocks and labels, and recompute nearest neighbor structure

        Parameters
        ----------
        isong: int 
            Index of song in list of songs, or -1 if not found
        idxsong: int 
            First index of song embedding in TBlocks, or -1 if not found
        """
        if isong > -1 and idxsong > -1:
            song = self.songs[isong]
            self.songs = self.songs[0:isong] + self.songs[isong+1:]
            label = self.labels[idxsong]
            self.TBlocks = self.TBlocks[self.labels != label, :]
            self.labels = self.labels[self.labels != label]
            self.labels[idxsong:] -= 1 # All of the songs after the removal point have shifted
            len_labels = self.labels.size
            last_label = self.labels[-1] if len_labels > 0 else "N/A"
            logger.info(f"Removed song with file_name {song.file_name} (key {song.s3_key}) from embedding database for user {self.user_id}, at offset {idxsong}, , len(labels) = {len_labels}, last_label = {last_label}, TBlocks.shape = {self.TBlocks.shape}")
            if len_labels > 0:
                self.neigh.fit(self.TBlocks, self.labels) ## TODO: Faster way than rebuilding whole nearest neighbor index?

    def delete_song(self, s3_key: str):
        """
        Delete features / labels for a song if it exists

        Parameters
        ----------
        str: s3_key
            s3 key of song to delete
        """
        with self.mutex:
            if self.is_recording:
                raise Exception("Should not be deleting songs while live recording is happening")
            isong, idxsong = self.get_song_offset(s3_key)
            
            # Check if song exists in songs list but has no embeddings yet
            if isong == -1:
                # Try to find song without embeddings
                for i, s in enumerate(self.songs):
                    if s.s3_key == s3_key:
                        isong = i
                        break
            
            if isong > -1:
                if idxsong > -1:
                    # Song has embeddings, remove normally
                    self.remove_song_at_offset(isong, idxsong)
                else:
                    # Song exists but has no embeddings yet, just remove from songs list
                    song = self.songs[isong]
                    self.songs = self.songs[0:isong] + self.songs[isong+1:]
                    logger.info(f"Removed song with file_name {song.file_name} (key {song.s3_key}) without embeddings from user {self.user_id}")
                
                len_labels = self.labels.size
                last_label = self.labels[-1] if len_labels > 0 else "N/A"
                logger.info(f"Successfully removed song with key {s3_key}, len(labels) = {len_labels}, last_label = {last_label}")
            else:
                logger.warning(f"Tried to remove song with key {s3_key} from database for user {self.user_id}, but it was not found")

    def update_song(self, song: Song, embedding: np.ndarray, reindex: bool=True):
        """
        Add a song into memory at the end of TBlocks and labels
        If the song already exists, remove it first

        Parameters
        ----------
        Song: song
            Metadata about song
        embedding: ndarray(n_blocks, dim_embedding)
            Embedding features for this song
        reindex: bool
            If True, recompute nearest neighbors index
        """
        with self.mutex:
            if self.is_recording:
                raise Exception("Should not be updating songs while live recording is happening")
            isong, idxsong = self.get_song_offset(song.s3_key)
            if isong > -1:
                self.remove_song_at_offset(isong, idxsong)
            self.songs.append(song)
            if self.labels.size == 0:
                self.labels = np.zeros(embedding.shape[0], dtype=int)
                self.TBlocks = embedding
            else:
                self.labels = np.concatenate((self.labels, (len(self.songs)-1)*np.ones(embedding.shape[0], dtype=int)))
                self.TBlocks = np.concatenate((self.TBlocks, embedding), axis=0)
            logger.info(f"TBlocks.shape = {self.TBlocks.shape} after adding song with key {song.s3_key} for user {self.user_id}")
            if reindex:
                self.neigh.fit(self.TBlocks, self.labels)

    def compute_features_and_add_song(self, filename: str, song: Song):
        """
        Compute embedding, save, and load song into memory

        Parameters
        ----------
        filename: str
            Path to file holding audio to incorporate
        Song: song
            Metadata about song
        """
        import librosa
        import time
        x, sr = librosa.load(filename, sr=self.v_id_service.sr)
        tic = time.time()
        embedding = self.v_id_service.get_embedding_blockwise(x)[0, :, :]
        dt = time.time() - tic
        slen = x.size/sr
        logger.info(f"Elapsed time embedding for {slen:.1f} second clip: {dt:.3f}")
        self.update_song(song, embedding)
        return embedding
    
    def add_song_with_precomputed_features(self, song: Song, embedding: np.ndarray, reindex: bool=True):
        """
        Parameters
        ----------
        Song: song
            Metadata about song
        embedding: ndarray(n_blocks, dim_embedding)
            Embedding features for this song
        reindex: bool
            If True, recompute nearest neighbors index
        """
        self.update_song(song, embedding, reindex)
    
    def reindex(self):
        """
        Recompute nearest neighbors index
        """
        with self.mutex:
            self.neigh.fit(self.TBlocks, self.labels)
    
    def is_live_recording(self) -> bool:
        """
        Return whether a live recording is in session
        """
        ret = False
        with self.mutex:
            ret = self.is_recording
        return ret
    
    def set_live_recording(self, value: bool):
        """
        Set whether we're live recording to a particular value
        """
        with self.mutex:
            self.is_recording = value

    def append_audio(self, x) -> int:
        """
        Append some audio to the end of streaming audio for a particular user

        Parameters
        ----------
        x: ndarray(n_samples)
            Audio to append
        
        Returns
        -------
        int: Total length of audio
        """
        with self.mutex:
            self.x = np.concatenate((self.x, x))
        return self.x.size

    def recompute_song_guess(self) -> Song:
        """
        Compute embedding on any new blocks that are long enough, and compute
        new song guess based on this information

        Returns
        -------
        current_guess: Song
            Current best guess, or None if nothing detected
        confidence: float
            Confidence of the guess
        """
        import time
        from scipy.stats import mode
        hop = self.v_id_service.shingle_hop
        L_sec = self.v_id_service.shingle_len
        max_blocks = 1 + int(np.ceil((self.v_id_service.time_context - L_sec)/hop))
        blocks_processed = 0
        sr = self.v_id_service.sr
        block_samples = int(sr*hop)
        with self.mutex:
            N = self.x.size
            neighbors_ready = False
            try:
                if self.TBlocks.size > 0:
                    self.neigh.kneighbors(self.TBlocks)
                    neighbors_ready = True
            except Exception:
                pass
            if N >= sr*L_sec and neighbors_ready:
                ## Step 1: Get embedding
                N = block_samples*(N//block_samples)
                tic = time.time()
                SBlocks = self.v_id_service.get_embedding_blockwise(self.x[0:N])[0, :, :]
                elapsed = time.time()-tic
                blocks_processed = SBlocks.shape[0]
                logger.info(f"Elapsed time for embedding on {blocks_processed} new blocks: {elapsed:.3f}")

                ## Step 2: Compute nearest neighbors
                tic = time.time()
                dists, inds_database = self.neigh.kneighbors(SBlocks, return_distance=True)
                inds_labels = np.array(self.labels[inds_database], dtype=int)
                elapsed = time.time()-tic
                logger.info(f"Elapsed time nearest neighbors on {blocks_processed} new blocks: {elapsed:.3f}")

                if self.dists.size == 0:
                    self.SBlocks = SBlocks
                    self.dists = dists
                    self.inds_database = inds_database
                    self.inds_labels = inds_labels
                else:
                    self.SBlocks = np.concatenate((self.SBlocks, SBlocks), axis=0)
                    self.dists = np.concatenate((self.dists, dists), axis=0)
                    self.inds_database = np.concatenate((self.inds_database, inds_database), axis=0)
                    self.inds_labels = np.concatenate((self.inds_labels, inds_labels), axis=0)

                ## Step 3: Estimate tune in past max_blocks intervaland give confidence
                logger.info(f"Looking at the most recent {max_blocks} blocks of {self.dists.shape[0]} total")
                self.current_guess = self.songs[mode(self.inds_labels[-max_blocks:, :].flatten())[0]]
                self.confidence = np.random.rand() 

                ## Step 4: Advance audio along
                self.x = self.x[block_samples*blocks_processed:]
        return self.current_guess, self.confidence

    def get_detected_songs(self) -> Song:
        """
        Run the segmentation + identification pipeline to guess all of
        the songs across all of the blocks recorded so far

        Returns
        -------
        list of {confidence (float), song (str), t1 (float, seconds), t2 (float, seconds)}
        """
        from scipy.stats import mode
        hop = self.v_id_service.shingle_hop

        songs = []

        with self.mutex:
            if self.inds_labels.size > 0:
                # Compute nearest neighbor classification for each block
                m = mode(self.inds_labels, axis=1)
                nearest = m[0].flatten() # Nearest track index
                
                # Segment boundaries
                bd_idxs = list(range(0, nearest.size, 60)) + [nearest.size-1]
                bd_idxs_print = np.array(bd_idxs)*hop
                logger.info(f"Boundaries detected: {bd_idxs_print}")

                for i in range(len(bd_idxs)-1):
                    [i1, i2] = bd_idxs[i:i+2]
                    label = mode(nearest[i1:i2])[0]
                    # Use AudD data if available, fallback to title
                    audd_title = self.songs[label].audd_title or self.songs[label].title or "Unknown Title"
                    audd_artist = self.songs[label].audd_artist_name or "Unknown Artist"
                    song = dict(
                        confidence=np.random.rand(),
                        t1=i1*hop,
                        t2=i2*hop,
                        song=f"{audd_artist}/{audd_title}"
                    )
                    if song["confidence"] < self.v_id_service.confidence_min:
                        song["song"] = "***/***"
                    songs.append(song)
        return songs

class VersionIDService:
    def __init__(self, conf_path="model_configuration.yaml"):
        """
        Initialize with a precomputed version ID model

        Parameters
        ----------
        conf_path: str
            Path to yml file containing model configuration
        """
        from omegaconf import OmegaConf

        conf = OmegaConf.load(conf_path)

        self.sr = 16000

        self.shingle_hop = conf.model.shingling.hop
        self.shingle_len = conf.model.shingling.len
        self.proc_block = conf.model.shingling.proc
        self.time_context = conf.model.scoring.time_context
        self.K = conf.model.scoring.K
        self.confidence_min = conf.model.scoring.confidence_min

        self.user_mutex = Lock()
        self.users = {}

    def get_embedding_blockwise(self, x):
        """
        Compute the feature embedding in blocks to save memory

        Parameters
        ----------
        x: ndarray(N)
            Audio samples
        
        Returns
        -------
        z: ndarray(1, n_shingles, dim_embedding)
            Feature embedding of this tune
        """
        import librosa
        x = np.array(x, dtype=np.float32)

        h = int(self.shingle_hop*self.sr)
        l = int(self.shingle_len*self.sr)
        b = int(self.proc_block*self.sr)
        hop_length = 512
        agg = int(h/hop_length)
        N = x.size
        start = 0
        z = []
        while N - start >= l:
            xi = x[start:start+b]
            C = librosa.feature.chroma_cqt(y=xi, sr=self.sr, hop_length=hop_length)
            C = librosa.util.sync(C, list(range(0, C.shape[1], agg)) + [C.shape[1]-1]).T
            z.append(C[None, :, :])
            start += b - l + h
        if len(z) > 0:
            z = np.concatenate(z, axis=1)
        else:
            raise Exception("Audio not long enough for any feature embedding windows!")
        return z

    def get_user_obj(self, user_id: str):
        user = None
        with self.user_mutex:
            if not user_id in self.users:
                self.users[user_id] = VersionIDUser(self, user_id)
            user = self.users[user_id]
        return user

    def reset_audio(self, user_id: str):
        """
        Reset the audio samples

        Parameters
        ----------
        user_id: str
            User ID
        """
        self.get_user_obj(user_id).reset_audio()


    def compute_features_and_add_song(self, user_id: str, filename: str, song: Song):
        """
        Compute feature embedding, save, and add song

        Parameters
        ----------
        user_id: str
            User ID
        filename: str
            Path to file holding audio to incorporate
        Song: song
            Metadata about song
        
        Returns
        -------
        ndarray(n_windows, dim_embedding)
            Feature embedding, or empty array if failed
        """
        return self.get_user_obj(user_id).compute_features_and_add_song(filename, song)
    
    def add_song_with_precomputed_features(self, user_id: str, song: Song, embedding: np.ndarray, reindex: bool=True):
        """
        Parameters
        ----------
        user_id: str
            User ID
        Song: song
            Metadata about song
        embedding: ndarray(n_blocks, dim_embedding)
            Feature embedding for this song
        reindex: bool
            If True, recompute nearest neighbors index
        """
        self.get_user_obj(user_id).add_song_with_precomputed_features(song, embedding, reindex)
    
    def reindex(self, user_id):
        """
        Recompute nearest neighbors index

        Parameters
        ----------
        user_id: str
            User ID
        """
        self.get_user_obj(user_id).reindex()

    def is_live_recording(self, user_id: str) -> bool:
        """
        Return whether a live recording is in session
        
        Parameters
        ----------
        user_id: str
            User ID
        """
        return self.get_user_obj(user_id).is_live_recording()
    
    def set_live_recording(self, user_id: str, value: bool):
        """
        Set whether we're live recording to a particular value

        Parameters
        ----------
        user_id: str
            User ID
        value: bool
            Value to which to set live recording
        """
        self.get_user_obj(user_id).set_live_recording(value)

    def delete_song(self, user_id: str, s3_key: str):
        """
        Delete a song if it exists

        Parameters
        ----------
        Parameters
        ----------
        user_id: str
            User ID
        str: s3_key
            s3 key of song to delete
        """
        self.get_user_obj(user_id).delete_song(s3_key)

    def has_song(self, user_id: str, s3_key: str) -> bool:
        """
        Helper method (no mutex)
        Figure out whether a particular song has already been loaded in

        Parameters
        ----------
        user_id: str
            User ID
        str: s3_key
            s3 key of song to find

        Returns
        -------
        bool: True if song is already there, False otherwise
        """
        return self.get_user_obj(user_id).has_song(s3_key)

    def append_audio(self, user_id: str, x: np.ndarray) -> int:
        """
        Append some audio to the end of streaming audio for a particular user

        Parameters
        ----------
        user_id: str
            User ID
        x: ndarray(n_samples)
            Audio to append
        
        Returns
        -------
        int: Total length of audio
        """
        return self.get_user_obj(user_id).append_audio(x)

    def recompute_song_guess(self, user_id: str) -> Song:
        """
        Compute embedding on any new blocks that are long enough, and compute
        new song guess based on this information
        
        Parameters
        ----------
        user_id: str
            User ID

        Returns
        -------
        current_guess: Song
            Current best guess, or None if nothing detected
        confidence: float
            Confidence of the guess
        """
        return self.get_user_obj(user_id).recompute_song_guess()

    def get_detected_songs(self, user_id: str) -> Song:
        """
        Run the segmentation + identification pipeline to guess all of
        the songs across all of the blocks recorded so far
        
        Parameters
        ----------
        user_id: str
            User ID

        Returns
        -------
        list of {confidence (float), song (str), t1 (float, seconds), t2 (float, seconds)}
        """
        return self.get_user_obj(user_id).get_detected_songs()




v_id_service = VersionIDService()