// 1. JSONBin Configuration
const BIN_ID = "69c8ea33ed015c742bc8ac1a";
const API_KEY = "$2a$10$ly19SnI1hV1Y6WWNJp3oi.Alio9aDlLisv.vmrkdc06RhgH51WDeC";

const ASK_REWARD = 10, ANSWER_REWARD = 5;
const KEYS = { profile: "doubtdeck.profile" };
const form = document.getElementById("doubtForm"), studentNameInput = document.getElementById("studentName"), studentGradeInput = document.getElementById("studentGrade"), subjectInput = document.getElementById("subject"), questionInput = document.getElementById("question"), message = document.getElementById("formMessage"), doubtImage = document.getElementById("doubtImage"), imagePreview = document.getElementById("imagePreview"), previewImage = document.getElementById("previewImage"), imageName = document.getElementById("imageName"), postsGrid = document.getElementById("postsGrid"), emptyPost = document.getElementById("emptyPost"), loginBtn = document.getElementById("loginBtn"), logoutBtn = document.getElementById("logoutBtn"), userLabel = document.getElementById("userLabel"), userChip = document.getElementById("userChip"), loginGuard = document.getElementById("loginGuard"), submitButton = form.querySelector('button[type="submit"]'), pointsValue = document.getElementById("pointsValue"), answerCountValue = document.getElementById("answerCountValue"), doubtCountValue = document.getElementById("doubtCountValue"), leaderboardList = document.getElementById("leaderboardList");

let currentUser = null, editingDoubtId = null, doubtsCache = [], answersCache = [], usersCache = [];
let isSaving = false;

// 2. Cloud Save aur Load System
const readProfile = () => { const r = localStorage.getItem(KEYS.profile); return r ? JSON.parse(r) : null; };
const writeProfile = (v) => localStorage.setItem(KEYS.profile, JSON.stringify(v));

const persist = async () => {
    writeProfile(currentUser);
    const response = await fetch(`https://api.jsonbin.io/v3/b/${BIN_ID}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Master-Key": API_KEY,
            "X-Bin-Versioning": "false"
        },
        body: JSON.stringify({ users: usersCache, doubts: doubtsCache, answers: answersCache })
    });
    let payload = null;
    try {
        payload = await response.json();
    } catch (err) {
        payload = null;
    }
    if (!response.ok) {
        const detail = payload?.message || payload?.error || `HTTP ${response.status}`;
        throw new Error(`Cloud save failed: ${detail}`);
    }
    return payload;
};

const id = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const getUser = (uid) => usersCache.find((u) => u.id === uid);
const badge = (u) => { const p = u?.points || 0, a = u?.answersPosted || 0; if (p >= 50 || a >= 10) return { label: "Top Contributor", className: "badge badge-top" }; if (p >= 25 || a >= 5) return { label: "Active Solver", className: "badge badge-active" }; if (p > 0 || a > 0) return { label: "Rising Helper", className: "badge badge-rising" }; return { label: "Viewer", className: "badge badge-viewer" }; };
const sortAll = () => { doubtsCache.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); answersCache.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); usersCache.sort((a, b) => (b.points || 0) - (a.points || 0)); };

function setMessage(text, ok = false) { message.textContent = text; message.classList.toggle("success", ok); }
function setSavingState(saving, label = "Saving...") { isSaving = saving; submitButton.disabled = saving; submitButton.textContent = saving ? label : (editingDoubtId ? "Update Doubt" : "Send Doubt"); }
function fileToDataUrl(file) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error("Unable to read image.")); reader.readAsDataURL(file); }); }
function resetImagePreview() { imagePreview.hidden = true; previewImage.removeAttribute("src"); imageName.textContent = ""; }
function resetFormState() { form.reset(); editingDoubtId = null; submitButton.textContent = "Send Doubt"; resetImagePreview(); studentNameInput.value = currentUser.name; studentGradeInput.value = currentUser.grade; }
function ensureLeaderboardEmptyState() { if (leaderboardList && !leaderboardList.children.length) { const item = document.createElement("li"); item.className = "leaderboard-empty"; item.textContent = "Start posting and helping to earn reward points."; leaderboardList.append(item); } }

function ensureCurrentUser() {
    currentUser = readProfile() || { uid: id("user"), name: "Local Student", grade: "8" };
    let user = getUser(currentUser.uid);
    if (!user) {
        user = { id: currentUser.uid, name: currentUser.name, grade: currentUser.grade, points: 0, doubtsPosted: 0, answersPosted: 0 };
        usersCache.push(user);
    } else {
        user.name = currentUser.name; user.grade = currentUser.grade;
    }
}

function applyProfileUi() {
    userLabel.textContent = `${currentUser.name} - Grade ${currentUser.grade}`;
    userChip.querySelector(".user-status-dot").style.background = "#0d7a5f";
    loginGuard.hidden = false;
    studentNameInput.value = currentUser.name;
    studentGradeInput.value = currentUser.grade;
    form.classList.remove("is-disabled");
}
function actionButton(label, className, onClick) { const button = document.createElement("button"); button.type = "button"; button.className = className; button.textContent = label; button.addEventListener("click", onClick); return button; }
function reward(uid, points, field) { const user = getUser(uid); if (!user) return; user.points += points; user[field] += 1; }
function removeQuestionReward(uid) { const user = getUser(uid); if (!user) return; user.points = Math.max(0, user.points - ASK_REWARD); user.doubtsPosted = Math.max(0, user.doubtsPosted - 1); }
function removeAnswerReward(uid) { const user = getUser(uid); if (!user) return; user.points = Math.max(0, user.points - ANSWER_REWARD); user.answersPosted = Math.max(0, user.answersPosted - 1); }
function updateCurrentUserStats() { if (!pointsValue || !answerCountValue || !doubtCountValue) return; const me = getUser(currentUser.uid); pointsValue.textContent = String(me?.points || 0); answerCountValue.textContent = String(me?.answersPosted || 0); doubtCountValue.textContent = String(me?.doubtsPosted || 0); }

function renderLeaderboard() {
    if (!leaderboardList) return;
    leaderboardList.innerHTML = "";
    if (!usersCache.length) { ensureLeaderboardEmptyState(); return; }
    usersCache.forEach((user, index) => {
        const b = badge(user), item = document.createElement("li"); item.className = "leaderboard-item";
        item.innerHTML = `<span class="leader-rank">#${index + 1}</span><div class="leader-copy"><strong>${user.name || "Student"}</strong><span>Grade ${user.grade || "-"}</span></div><div class="leader-side"><span class="${b.className}">${b.label}</span><span class="leader-score">${user.points || 0} pts</span></div>`;
        leaderboardList.append(item);
    });
}

function buildAnswersSection(doubt) {
    const wrap = document.createElement("div"); wrap.className = "answers-wrap";
    const title = document.createElement("div"); title.className = "answers-header";
    title.innerHTML = `<h4>Answers</h4><span>${answersCache.filter((a) => a.doubtId === doubt.id).length}</span>`; wrap.append(title);
    const answers = answersCache.filter((a) => a.doubtId === doubt.id);
    if (!answers.length) {
        const empty = document.createElement("p"); empty.className = "answers-empty"; empty.textContent = "No answers yet. Be the first to help."; wrap.append(empty);
    } else {
        const list = document.createElement("div"); list.className = "answer-list";
        answers.forEach((answer) => {
            const b = badge(getUser(answer.userId)), card = document.createElement("div"); card.className = "answer-card";
            card.innerHTML = `<div class="answer-meta"><div class="answer-author"><strong>${answer.name}</strong><span>Grade ${answer.grade}</span></div><span class="${b.className}">${b.label}</span></div><p class="answer-text">${answer.answer}</p>`;
            if (currentUser.uid === answer.userId) {
                card.append(actionButton("Delete Answer", "btn btn-danger btn-answer", async () => {
                    const previousAnswers = [...answersCache], previousUsers = usersCache.map((user) => ({ ...user }));
                    answersCache = answersCache.filter((entry) => entry.id !== answer.id);
                    removeAnswerReward(answer.userId);
                    sortAll();
                    try {
                        await persist();
                        renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); setMessage("Your answer has been deleted.", true);
                    } catch (err) {
                        answersCache = previousAnswers;
                        usersCache = previousUsers;
                        sortAll();
                        renderLeaderboard(); updateCurrentUserStats(); renderDoubts();
                        setMessage("Cloud save failed. Your answer was not deleted.");
                        console.error(err);
                    }
                }));
            }
            list.append(card);
        });
        wrap.append(list);
    }
    const answerForm = document.createElement("form"); answerForm.className = "answer-form";
    answerForm.innerHTML = `<textarea rows="3" placeholder="Write a helpful answer..."></textarea><button type="submit" class="btn btn-secondary btn-answer-submit">Post Answer</button>`;
    answerForm.addEventListener("submit", async (event) => {
        event.preventDefault(); const box = answerForm.querySelector("textarea"), answerText = box.value.trim();
        if (!answerText) { setMessage("Please write an answer before submitting."); return; }
        const previousAnswers = [...answersCache], previousUsers = usersCache.map((user) => ({ ...user }));
        answersCache.unshift({ id: id("answer"), doubtId: doubt.id, answer: answerText, name: currentUser.name, grade: currentUser.grade, userId: currentUser.uid, createdAt: Date.now() });
        reward(currentUser.uid, ANSWER_REWARD, "answersPosted"); sortAll();
        try {
            await persist();
            renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); setMessage(`Answer posted. You earned ${ANSWER_REWARD} reward points.`, true);
        } catch (err) {
            answersCache = previousAnswers;
            usersCache = previousUsers;
            sortAll();
            renderLeaderboard(); updateCurrentUserStats(); renderDoubts();
            setMessage("Cloud save failed. Your answer was not posted.");
            console.error(err);
        }
    });
    wrap.append(answerForm); return wrap;
}

function renderDoubtCard(doubt) {
    const isOwner = currentUser.uid === doubt.userId, b = badge(getUser(doubt.userId)), card = document.createElement("article"); card.className = "post-card";
    card.innerHTML = `<div class="post-meta"><span class="post-name">${doubt.name}</span><span class="tag">${doubt.subject}</span></div><h3>Student Doubt</h3><p class="post-owner">Grade ${doubt.grade}</p><div class="activity-meta"><span class="${b.className}">${b.label}</span></div><p class="post-question">${doubt.question}</p>`;
    if (doubt.imageDataUrl) { const img = document.createElement("img"); img.className = "post-image"; img.src = doubt.imageDataUrl; img.alt = `Attachment for ${doubt.name}'s doubt`; card.append(img); }
    const rewardRow = document.createElement("div"); rewardRow.className = "reward-row";
    rewardRow.innerHTML = `<span class="reward-pill">+${ASK_REWARD} points for posting</span><span class="reward-pill reward-soft">+${ANSWER_REWARD} points per answer</span>`; card.append(rewardRow);
    if (isOwner) {
        const actions = document.createElement("div"); actions.className = "post-actions";
        actions.append(
            actionButton("Edit", "btn btn-secondary", () => { editingDoubtId = doubt.id; studentNameInput.value = doubt.name; studentGradeInput.value = doubt.grade; subjectInput.value = doubt.subject; questionInput.value = doubt.question; submitButton.textContent = "Update Doubt"; setMessage("Editing your doubt. Change the fields and submit to save."); window.location.hash = "ask"; }),
            actionButton("Delete", "btn btn-danger", async () => {
                const previousDoubts = [...doubtsCache], previousAnswers = [...answersCache], previousUsers = usersCache.map((user) => ({ ...user }));
                answersCache.filter((a) => a.doubtId === doubt.id).forEach((a) => removeAnswerReward(a.userId));
                answersCache = answersCache.filter((a) => a.doubtId !== doubt.id); doubtsCache = doubtsCache.filter((entry) => entry.id !== doubt.id);
                removeQuestionReward(doubt.userId); if (editingDoubtId === doubt.id) resetFormState();
                sortAll();
                try {
                    await persist();
                    renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); setMessage("Your doubt has been deleted.", true);
                } catch (err) {
                    doubtsCache = previousDoubts;
                    answersCache = previousAnswers;
                    usersCache = previousUsers;
                    sortAll();
                    renderLeaderboard(); updateCurrentUserStats(); renderDoubts();
                    setMessage("Cloud save failed. Your doubt was not deleted.");
                    console.error(err);
                }
            })
        );
        card.append(actions);
    }
    card.append(buildAnswersSection(doubt)); return card;
}

function renderDoubts() { postsGrid.innerHTML = ""; if (!doubtsCache.length) { emptyPost.hidden = false; postsGrid.append(emptyPost); return; } emptyPost.hidden = true; doubtsCache.forEach((doubt) => postsGrid.append(renderDoubtCard(doubt))); }

async function handleSubmit(event) {
    event.preventDefault(); const name = studentNameInput.value.trim(), grade = studentGradeInput.value.trim(), subject = subjectInput.value, question = questionInput.value.trim(), file = doubtImage.files[0];
    if (!name || !grade || !subject || !question) { setMessage("Please fill in all fields before sending your doubt."); return; }
    if (isSaving) { return; }
    const previousCurrentUser = currentUser ? { ...currentUser } : null;
    currentUser.name = name; currentUser.grade = grade; const user = getUser(currentUser.uid); if (user) { user.name = name; user.grade = grade; }
    setSavingState(true, editingDoubtId ? "Updating..." : "Saving...");
    setMessage("Saving doubt to cloud...", true);
    const previousDoubts = [...doubtsCache], previousUsers = usersCache.map((entry) => ({ ...entry }));
    try {
        const existingDoubt = editingDoubtId ? doubtsCache.find((entry) => entry.id === editingDoubtId) : null;
        const imageDataUrl = file ? await fileToDataUrl(file) : (existingDoubt?.imageDataUrl || null);
        const payload = { name, grade, subject, question, userId: currentUser.uid, imageDataUrl, updatedAt: Date.now() };
        if (editingDoubtId) {
            const target = existingDoubt;
            if (!target) throw new Error("The doubt you tried to edit was not found.");
            Object.assign(target, payload);
            sortAll();
            await persist();
            renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); resetFormState();
            setMessage("Your doubt has been updated in the live cloud database.", true);
        } else {
            doubtsCache.unshift({ id: id("doubt"), ...payload, createdAt: Date.now() });
            reward(currentUser.uid, ASK_REWARD, "doubtsPosted");
            sortAll();
            await persist();
            renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); resetFormState();
            setMessage(`Your doubt has been posted to the live cloud database. You earned ${ASK_REWARD} reward points.`, true);
        }
    } catch (err) {
        currentUser = previousCurrentUser;
        doubtsCache = previousDoubts;
        usersCache = previousUsers;
        sortAll();
        applyProfileUi();
        renderLeaderboard(); updateCurrentUserStats(); renderDoubts();
        setMessage("Cloud save failed. Your doubt was not posted.");
        console.error(err);
    } finally {
        setSavingState(false);
    }
}

function wireImagePreview() { doubtImage.addEventListener("change", () => { const file = doubtImage.files[0]; if (!file) { resetImagePreview(); return; } previewImage.src = URL.createObjectURL(file); imageName.textContent = `Attached image: ${file.name}`; imagePreview.hidden = false; }); }

function wireProfileButtons() {
    loginBtn.addEventListener("click", async () => {
        const nextName = window.prompt("Enter your name:", currentUser.name); if (!nextName) return;
        const nextGrade = window.prompt("Enter your grade:", currentUser.grade); if (!nextGrade) return;
        const previousUser = { ...currentUser }, previousUsers = usersCache.map((user) => ({ ...user }));
        currentUser.name = nextName.trim(); currentUser.grade = nextGrade.trim();
        const user = getUser(currentUser.uid); if (user) { user.name = currentUser.name; user.grade = currentUser.grade; }
        sortAll();
        try {
            await persist();
            applyProfileUi(); renderLeaderboard(); renderDoubts(); setMessage("Your profile has been updated.", true);
        } catch (err) {
            currentUser = previousUser;
            usersCache = previousUsers;
            sortAll();
            applyProfileUi(); renderLeaderboard(); renderDoubts();
            setMessage("Cloud save failed. Your profile update was not saved.");
            console.error(err);
        }
    });
    logoutBtn.addEventListener("click", async () => {
        const previousUser = currentUser ? { ...currentUser } : null;
        const previousUsers = usersCache.map((user) => ({ ...user }));
        currentUser = { uid: id("user"), name: "Local Student", grade: "8" };
        ensureCurrentUser();
        sortAll();
        try {
            await persist();
            resetFormState(); applyProfileUi(); renderLeaderboard(); updateCurrentUserStats(); renderDoubts(); setMessage("A fresh profile has been created.", true);
        } catch (err) {
            currentUser = previousUser;
            usersCache = previousUsers;
            sortAll();
            resetFormState(); applyProfileUi(); renderLeaderboard(); updateCurrentUserStats(); renderDoubts();
            setMessage("Cloud save failed. A fresh profile was not created.");
            console.error(err);
        }
    });
}

// 3. Website Start hone par Cloud se Data laana
async function startLiveWebsite() {
    setMessage("Loading cloud data... Please wait.");
    try {
        const res = await fetch(`https://api.jsonbin.io/v3/b/${BIN_ID}/latest`, {
            headers: { "Accept": "application/json", "X-Master-Key": API_KEY }
        });
        if (!res.ok) {
            throw new Error(`Cloud load failed with HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data.record) {
            usersCache = data.record.users || [];
            doubtsCache = data.record.doubts || [];
            answersCache = data.record.answers || [];
        } else {
            usersCache = []; doubtsCache = []; answersCache = [];
        }
    } catch (e) {
        console.error("Cloud data load error", e);
        usersCache = []; doubtsCache = []; answersCache = [];
    }

    currentUser = readProfile() || { uid: id("user"), name: "Local Student", grade: "8" };
    ensureCurrentUser();
    sortAll();
    try {
        await persist();
    } catch (err) {
        console.error("Cloud user sync error", err);
        setMessage("Cloud connected, but the current profile could not be synced yet.");
    }
    applyProfileUi();
    renderLeaderboard();
    updateCurrentUserStats();
    renderDoubts();
    wireImagePreview();
    wireProfileButtons();
    form.addEventListener("submit", handleSubmit);
    setMessage("Live cloud database connected.", true);
}

startLiveWebsite();
