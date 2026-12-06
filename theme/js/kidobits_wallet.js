/**
 * Kidobits Platform - Unified Wallet, Progression & Gamification Engine
 * Handles Stars (Leaderboard), Coins (Shop), Streak, Badges & Continue Lesson.
 * Synchronizes with Kidobits Backend API (/kidobits/api/progress/*).
 */
(function() {
  const STORAGE_KEY = 'kidobits_profile_v1';
  const API_BASE = '/kidobits/api';
  let leaderboardCache = null;
  let leaderboardLoading = false;
  let leaderboardLoaded = false;

  // Cross-device wallet persistence. Server holds the authoritative copy;
  // localStorage stays the local cache/fallback when the API is unavailable.
  const _walletCloud = {
    user: 'guest',
    ready: false,
    timer: null,
    updatedAt: 0
  };

  function _walletIdentity() {
    try {
      if (window.KidobitsAuth && window.KidobitsAuth.getProfile) {
        const a = window.KidobitsAuth.getProfile();
        if (a && (a.user_id || a.line_user_id || a.id)) {
          return String(a.user_id || a.line_user_id || a.id);
        }
      }
    } catch (e) {}
    try {
      const raw = localStorage.getItem('kidobits_auth_user');
      if (raw) {
        const a = JSON.parse(raw);
        if (a && (a.user_id || a.line_user_id || a.id)) {
          return String(a.user_id || a.line_user_id || a.id);
        }
      }
    } catch (e) {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const u = JSON.parse(raw);
        if (u && u.userId && u.userId !== 'guest') return String(u.userId);
      }
    } catch (e) {}
    return 'guest';
  }

  function _pushWalletToCloud(user) {
    const uid = _walletIdentity();
    const payload = {
      user_id: uid,
      state: {
        stars: user.stars, coins: user.coins, streak: user.streak,
        lastActiveDate: user.lastActiveDate,
        completedLessons: user.completedLessons,
        inventory: user.inventory, avatarHat: user.avatarHat,
        unlockedBadges: user.unlockedBadges
      },
      updated_at: Date.now()
    };
    return fetch(`${API_BASE}/wallet/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(r => r.json()).then(d => {
      if (d && typeof d.updated_at === 'number') _walletCloud.updatedAt = d.updated_at;
      return d;
    }).catch(e => { console.warn('KidobitsWallet: cloud save skipped', e.message); return null; });
  }

  async function _loadWalletFromCloud() {
    const uid = _walletIdentity();
    _walletCloud.user = uid;
    try {
      const res = await fetch(`${API_BASE}/wallet/get?user_id=${encodeURIComponent(uid)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.ok && data.has_state && data.state && typeof data.state === 'object') {
        const local = KidobitsWallet.getUser();
        const cloud = data.state;
        const merged = Object.assign({}, local, cloud);
        // Fresh local writes (before this page loaded) must not be lost.
        const localTs = Number(local.walletUpdatedAt || 0);
        const cloudTs = Number(data.updated_at || 0);
        const winner = localTs > cloudTs ? local : merged;
        // Keep local clock aligned with the server after adoption.
        winner.walletUpdatedAt = (localTs > cloudTs ? localTs : cloudTs);
        KidobitsWallet.saveUser(winner, { skipCloud: true, keepTimestamp: true });
        _walletCloud.updatedAt = winner.walletUpdatedAt;
        if (localTs > cloudTs || JSON.stringify(cloud) !== JSON.stringify(winner)) {
          _pushWalletToCloud(winner);
        }
      } else if (data && data.ok && !data.has_state) {
        // Never seed the server with the demo default (1240) — only a real
        // local write is allowed to create cloud state.
        const u = KidobitsWallet.getUser();
        if (Number(u.walletUpdatedAt || 0) > 0) _pushWalletToCloud(u);
      }
    } catch (e) {
      console.warn('KidobitsWallet: cloud load skipped (offline)', e.message);
    }
    _walletCloud.ready = true;
  }

  const DEFAULT_USER = {
    userId: 'guest',
    name: 'น้องเอ็มม่า',
    avatar: '👧',
    avatarHat: '',
    stars: 1240,
    coins: 350,
    streak: 7,
    lastActiveDate: new Date().toISOString().split('T')[0],
    completedLessons: ['L1.01'],
    lastLesson: {
      subject: 'Phonics',
      subjectIcon: '🔤',
      lessonId: 'L1.01',
      title: 'Level 1: -at family',
      url: 'theme_phonicsLesson.html?lesson=L1.01',
      stars: 3,
      step: 1,
      totalSteps: 5,
      percent: 20,
      done: false,
      updatedAt: new Date().toISOString()
    },
    inventory: ['hat_starry'],
    unlockedBadges: ['first_word', 'streak_7']
  };

  const KidobitsWallet = {
    getUser() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = Object.assign({}, DEFAULT_USER, parsed);
          // Legacy local profiles have no timestamp: treat as real local data.
          // A seeded default explicitly carries 0 and stays non-authoritative.
          if (typeof parsed.walletUpdatedAt !== 'number') merged.walletUpdatedAt = Date.now();
          return merged;
        }
      } catch (e) {
        console.warn('KidobitsWallet: Error reading localStorage', e);
      }
      // Seeding the default profile is NOT a user write. Give it timestamp 0
      // and never push it, otherwise a fresh device would clobber real cloud
      // stars (1240 fake beating the actual balance).
      const seed = Object.assign({}, DEFAULT_USER);
      seed.walletUpdatedAt = 0;
      this.saveUser(seed, { skipCloud: true, keepTimestamp: true });
      return Object.assign({}, seed);
    },

    saveUser(user, opts) {
      // Stamp every real write so a stale device can never clobber a newer
      // balance. Seeding/adopting must preserve the authoritative timestamp.
      if (!(opts && opts.keepTimestamp)) user.walletUpdatedAt = Date.now();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
        window.dispatchEvent(new CustomEvent('kidobits_wallet_updated', { detail: user }));
      } catch (e) {
        console.error('KidobitsWallet: Error writing localStorage', e);
      }
      if (!(opts && opts.skipCloud)) {
        clearTimeout(_walletCloud.timer);
        _walletCloud.timer = setTimeout(() => {
          if (_walletCloud.ready && _walletIdentity() === _walletCloud.user) {
            _pushWalletToCloud(user);
          }
        }, 250);
      }
    },

    addReward(starsEarned = 10, coinsEarned = 20, lessonMeta = null) {
      const user = this.getUser();
      user.stars = (Number(user.stars) || 0) + Number(starsEarned);
      user.coins = (Number(user.coins) || 0) + Number(coinsEarned);

      // Check daily streak
      const today = new Date().toISOString().split('T')[0];
      if (user.lastActiveDate !== today) {
        user.streak = (Number(user.streak) || 0) + 1;
        user.lastActiveDate = today;
      }

      if (lessonMeta && lessonMeta.lessonId) {
        user.completedLessons = user.completedLessons || [];
        if (!user.completedLessons.includes(lessonMeta.lessonId)) {
          user.completedLessons.push(lessonMeta.lessonId);
        }
        user.lastLesson = {
          subject: lessonMeta.subject || 'Phonics',
          subjectIcon: lessonMeta.subjectIcon || '🔤',
          lessonId: lessonMeta.lessonId,
          title: lessonMeta.title || lessonMeta.lessonId,
          url: lessonMeta.url || `theme_phonicsLesson.html?lesson=${lessonMeta.lessonId}`,
          stars: lessonMeta.stars || 3,
          step: lessonMeta.step || 5,
          totalSteps: lessonMeta.totalSteps || 5,
          percent: 100,
          done: true,
          updatedAt: new Date().toISOString()
        };
        // Also sync completion to API
        this.saveProgress({
          ...lessonMeta,
          step: 5,
          totalSteps: 5,
          done: true,
          percent: 100
        });
        this._pushLessonScore(user, lessonMeta, starsEarned);
      }

      this.saveUser(user);
      return user;
    },

    addStars(starsEarned = 1, lessonMeta = null) {
      const s = Number(starsEarned) || 0;
      return this.addReward(s, s * 2, lessonMeta);
    },

    addCoins(coinsEarned = 1, lessonMeta = null) {
      const c = Number(coinsEarned) || 0;
      return this.addReward(Math.max(1, Math.round(c / 2)), c, lessonMeta);
    },

    async syncCrossDeviceProgress() {
      try {
        const u = this.getUser();
        const data = await this.getAllProgress(u.userId || 'guest');
        if (!data || !Array.isArray(data.items)) return;
        const coding = JSON.parse(localStorage.getItem('kidobits_coding_stars_v1') || '{}');
        const science = JSON.parse(localStorage.getItem('kidobits_science_done_v1') || '{}');
        const life = JSON.parse(localStorage.getItem('kidobits_life_done_v1') || '{}');
        const brain = JSON.parse(localStorage.getItem('kidobits_braingym_done_v1') || '{}');
        let changed = false;
        data.items.forEach(it => {
          const lid = String(it.lesson_id || '');
          if (lid.startsWith('Coding_L')) {
            const idx = parseInt(lid.slice(8), 10) - 1;
            if (idx >= 0 && !coding[idx]) { coding[idx] = 3; changed = true; }
          } else if (lid.startsWith('Science_L')) {
            const idx = parseInt(lid.slice(9), 10) - 1;
            if (idx >= 0 && !science[idx]) { science[idx] = true; changed = true; }
          } else if (lid.startsWith('Life_L')) {
            const idx = parseInt(lid.slice(6), 10) - 1;
            if (idx >= 0 && !life[idx]) { life[idx] = true; changed = true; }
          } else if (lid.startsWith('Brain_')) {
            const bid = lid.slice(6);
            if (bid && !brain[bid]) { brain[bid] = true; changed = true; }
          }
        });
        if (changed) {
          localStorage.setItem('kidobits_coding_stars_v1', JSON.stringify(coding));
          localStorage.setItem('kidobits_science_done_v1', JSON.stringify(science));
          localStorage.setItem('kidobits_life_done_v1', JSON.stringify(life));
          localStorage.setItem('kidobits_braingym_done_v1', JSON.stringify(brain));
        }
      } catch(e) {}
    },

    setLastLesson(lessonMeta) {
      const user = this.getUser();
      const step = lessonMeta.step || 1;
      const totalSteps = lessonMeta.totalSteps || 5;
      const done = Boolean(lessonMeta.done);
      const percent = done ? 100 : Math.min(99, Math.max(5, Math.round((step / totalSteps) * 100)));

      user.lastLesson = {
        subject: lessonMeta.subject || 'Phonics',
        subjectIcon: lessonMeta.subjectIcon || '🔤',
        lessonId: lessonMeta.lessonId,
        title: lessonMeta.title || lessonMeta.lessonId,
        url: lessonMeta.url || `theme_phonicsLesson.html?lesson=${lessonMeta.lessonId}&step=${step}`,
        stars: lessonMeta.stars || 3,
        step: step,
        totalSteps: totalSteps,
        percent: percent,
        done: done,
        updatedAt: new Date().toISOString()
      };
      this.saveUser(user);
      return user;
    },

    // -------------------------------------------------------------
    // Progress API Integration (Continue Lesson System)
    // -------------------------------------------------------------
    async saveProgress(lessonMeta) {
      if (!lessonMeta || !lessonMeta.lessonId) return null;
      this.setLastLesson(lessonMeta);

      const user = this.getUser();
      const payload = {
        user_id: user.userId || 'guest',
        subject: lessonMeta.subject || 'Phonics',
        lesson_id: lessonMeta.lessonId,
        level: lessonMeta.level || null,
        step: lessonMeta.step || 1,
        item_index: lessonMeta.itemIndex || lessonMeta.index || 0,
        total_steps: lessonMeta.totalSteps || 5,
        done: Boolean(lessonMeta.done),
        title: lessonMeta.title || '',
        url: lessonMeta.url || `theme_phonicsLesson.html?lesson=${lessonMeta.lessonId}&step=${lessonMeta.step || 1}`
      };

      try {
        const res = await fetch(`${API_BASE}/progress/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        return data;
      } catch (err) {
        console.warn('KidobitsWallet: Failed to sync progress to API', err);
        return null;
      }
    },

    async fetchLatestProgress(userId = 'guest', subject = '') {
      try {
        let url = `${API_BASE}/progress/latest?user_id=${encodeURIComponent(userId)}`;
        if (subject) url += `&subject=${encodeURIComponent(subject)}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data && data.ok && data.has_progress && data.latest) {
          const l = data.latest;
          const user = this.getUser();
          user.lastLesson = {
            subject: l.subject || 'Phonics',
            subjectIcon: '🔤',
            lessonId: l.lesson_id,
            title: l.title,
            url: l.url,
            step: l.step,
            totalSteps: l.total_steps || 5,
            percent: l.percent,
            done: l.done,
            nextLessonId: l.next_lesson_id,
            updatedAt: new Date(l.updated_at * 1000).toISOString()
          };
          this.saveUser(user);
          return user.lastLesson;
        }
      } catch (err) {
        console.warn('KidobitsWallet: Failed to fetch latest progress from API', err);
      }
      return this.getUser().lastLesson;
    },

    async getAllProgress(userId = 'guest') {
      try {
        const res = await fetch(`${API_BASE}/progress/all?user_id=${encodeURIComponent(userId)}`);
        return await res.json();
      } catch (err) {
        console.warn('KidobitsWallet: Failed to fetch all progress', err);
        return null;
      }
    },

    buyItem(itemId, priceInCoins, itemType = 'hat') {
      const user = this.getUser();
      priceInCoins = Number(priceInCoins) || 0;
      if (user.coins < priceInCoins) {
        return { success: false, reason: 'not_enough_coins' };
      }
      user.coins -= priceInCoins;
      user.inventory = user.inventory || [];
      if (!user.inventory.includes(itemId)) {
        user.inventory.push(itemId);
      }
      if (itemType === 'hat') {
        user.avatarHat = itemId;
      }
      this.saveUser(user);
      return { success: true, user };
    },

    _leaderboardEmoji(name) {
      const m = String(name || '').match(/\p{Extended_Pictographic}/u);
      return m ? m[0] : '👧';
    },

    // Resolve the signed-in LINE/ERP identity, falling back to the local
    // profile only when there is no authenticated session.
    _leaderboardIdentity() {
      let authUser = null;
      try {
        if (window.KidobitsAuth && window.KidobitsAuth.getProfile) {
          authUser = window.KidobitsAuth.getProfile();
        }
      } catch (e) {}
      if (!authUser) {
        try {
          const raw = localStorage.getItem('kidobits_auth_user');
          if (raw) authUser = JSON.parse(raw);
        } catch (e) {}
      }
      const user = this.getUser();
      const userId = (authUser && (authUser.user_id || authUser.line_user_id || authUser.id)) || user.userId || '';
      const name = (authUser && (authUser.student_name || authUser.studentName || authUser.name)) || user.name || '';
      const avatarUrl = (authUser && (authUser.student_avatar_url || authUser.avatar_url || authUser.social_avatar_url)) || user.avatarUrl || '';
      return { userId, name, avatarUrl };
    },

    // Report a genuinely completed lesson to the leaderboard. Each
    // (user_id, lesson_id) is pushed at most once so replaying a lesson never
    // inflates the ranking. Anonymous/stale identities are never reported.
    _pushLessonScore(user, lessonMeta, starsEarned) {
      try {
        const identity = this._leaderboardIdentity();
        const uid = identity.userId;
        const lid = String((lessonMeta && lessonMeta.lessonId) || '');
        if (!uid || uid === 'guest' || !lid) return;
        const key = 'kidobits_score_pushed_v1';
        let pushed = {};
        try { pushed = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
        const dedupeKey = uid + ':' + lid;
        if (pushed[dedupeKey]) return;
        pushed[dedupeKey] = Date.now();
        localStorage.setItem(key, JSON.stringify(pushed));

        const raw = String((lessonMeta && lessonMeta.subject) || 'phonics').toLowerCase();
        const subject = raw.indexOf('math') > -1 ? 'math'
          : (raw.indexOf('chin') > -1 || raw.indexOf('中文') > -1) ? 'chinese' : 'phonics';
        fetch('/api/v1/leaderboard/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: uid,
            name: identity.name || user.name || 'นักเรียน',
            avatar_url: identity.avatarUrl || '',
            subject: subject,
            stars_added: Math.max(1, Number(starsEarned) || 1),
            streak_days: Number(user.streak) || 1
          })
        }).then(r => {
          if (!r.ok) console.warn('KidobitsWallet: leaderboard score rejected', r.status);
          return r.json().catch(() => ({}));
        }).catch(e => console.warn('KidobitsWallet: leaderboard score unavailable', e.message));
      } catch (e) {}
    },

    _localLeaderboard() {
      const user = this.getUser();
      const me = {
        id: user.userId || 'me',
        name: `${user.name} (คุณ)`,
        avatar: user.avatar || '👧',
        avatarUrl: user.avatarUrl || '',
        stars: Number(user.stars) || 0,
        isUser: true,
        rank: 1
      };
      return {
        ranking: [me],
        userRank: 1,
        userStars: me.stars,
        userCoins: user.coins,
        top3: [me],
        live: false,
        timeframe: 'local',
        total: 1
      };
    },

    _mapLeaderboard(data, me) {
      const rows = Array.isArray(data && data.rankings) ? data.rankings : [];
      const meId = String((me && (me.user_id || me.id)) || '');
      const meRank = Number(me && me.rank) || 0;
      const user = this.getUser();

      const ranking = rows.map((r, idx) => {
        const rank = Number(r.rank) || idx + 1;
        const name = r.name || `ผู้เล่น ${rank}`;
        const id = String(r.user_id || `rank-${rank}`);
        return {
          id,
          name,
          avatar: this._leaderboardEmoji(name),
          avatarUrl: r.avatar_url || '',
          school: r.school || '',
          grade: r.grade || '',
          stars: Number(r.stars) || 0,
          streak: Number(r.streak_days) || 0,
          badges: Number(r.badges_count) || 0,
          // Match by real user id only. Name/rank matching falsely flags
          // another student when two players share a name or rank.
          isUser: !!meId && id === meId,
          rank
        };
      });

      const meRow = ranking.find(x => x.isUser);
      const userRank = meRank || (meRow && meRow.rank) || 0;
      const userStars = Number(me && me.stars) || (meRow && meRow.stars) || Number(user.stars) || 0;

      return {
        ranking,
        userRank,
        userStars,
        userCoins: Number(user.coins) || 0,
        top3: ranking.slice(0, 3),
        live: true,
        authed: !!meId,
        timeframe: (data && data.timeframe) || 'weekly',
        total: Number(data && data.total) || ranking.length
      };
    },

    async refreshLeaderboard() {
      try {
        const identity = this._leaderboardIdentity();
        const lbRes = await fetch('/api/v1/leaderboard', { cache: 'no-store' });
        if (!lbRes.ok) throw new Error('leaderboard http ' + lbRes.status);
        const data = await lbRes.json();
        let me = null;
        // Only call /me with a concrete signed-in identity. The API no longer
        // returns a fake "me" for anonymous visitors.
        if (identity.userId && identity.userId !== 'guest') {
          const meRes = await fetch(
            '/api/v1/leaderboard/me?user_id=' + encodeURIComponent(identity.userId),
            { cache: 'no-store' }
          );
          if (meRes.ok) me = await meRes.json();
          else console.warn('KidobitsWallet: leaderboard /me unavailable', meRes.status);
        }
        leaderboardCache = this._mapLeaderboard(data, me);
      } catch (e) {
        console.warn('KidobitsWallet: leaderboard API unavailable, using local-only data', e);
        leaderboardCache = this._localLeaderboard();
      }
      leaderboardLoaded = true;
      window.dispatchEvent(new CustomEvent('kidobits_leaderboard_updated', { detail: leaderboardCache }));
      return leaderboardCache;
    },

    getLeaderboard() {
      if (leaderboardCache) return leaderboardCache;
      if (!leaderboardLoading) {
        leaderboardLoading = true;
        this.refreshLeaderboard().finally(() => { leaderboardLoading = false; });
      }
      return this._localLeaderboard();
    }
  };

  window.KidobitsWallet = KidobitsWallet;
  _loadWalletFromCloud();
  window.addEventListener('kidobits_auth_updated', () => {
    const uid = _walletIdentity();
    if (uid !== _walletCloud.user) _loadWalletFromCloud();
  });
})();
