// ===== 连接 Supabase（publishable key 可以公开，安全由数据库规则保证）=====
const SUPABASE_URL = 'https://zkgtsmzjqihrlhrjedus.supabase.co';
const SUPABASE_KEY = 'sb_publishable_aNQO9zeKKpXU44kqOgzoaA_kabi5GQW';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ===== 界面只调用这里的函数，以后换后端只需改这个文件 =====
const api = {
  // 登录：发送邮件，点击邮件里的链接即可登录
  async signIn(email) {
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.href.split('#')[0] }
    });
    if (error) throw error;
  },
  async signOut() { await sb.auth.signOut(); },
  async user() {
    const { data } = await sb.auth.getUser();
    return data.user;
  },

  // 空间：创建或用邀请码加入
  async createCouple() {
    const { data, error } = await sb.rpc('create_couple');
    if (error) throw error;
    return data;                       // 返回空间 id
  },
  async joinCouple(code) {
    const { data, error } = await sb.rpc('join_couple', { code });
    if (error) throw error;
    return data;
  },
  async myCouple() {
    const { data, error } = await sb.from('members')
      .select('couple_id, couples(invite_code, start_date)').limit(1);
    if (error) throw error;
    return data[0] ?? null;            // 没有空间时返回 null
  },

  // 碎碎念
  async listNotes(cid) {
    const { data, error } = await sb.from('notes').select('*')
      .eq('couple_id', cid).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },
  async addNote(cid, body, mood) {
    const u = await this.user();
    const { error } = await sb.from('notes').insert({ couple_id: cid, author: u.id, body, mood });
    if (error) throw error;
  },
  async markNoteRead(note) {
    const u = await this.user();
    if (note.read_by.includes(u.id)) return;
    const { error } = await sb.from('notes')
      .update({ read_by: [...note.read_by, u.id] }).eq('id', note.id);
    if (error) throw error;
  },

  // 待办
  async listTodos(cid) {
    const { data, error } = await sb.from('todos').select('*')
      .eq('couple_id', cid).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },
  async addTodo(cid, text, visibility) {
    const u = await this.user();
    const { error } = await sb.from('todos').insert({ couple_id: cid, author: u.id, text, visibility });
    if (error) throw error;
  },
  async setTodoDone(id, done) {
    const { error } = await sb.from('todos').update({ done }).eq('id', id);
    if (error) throw error;
  },
  async deleteTodo(id) {
    const { error } = await sb.from('todos').delete().eq('id', id);
    if (error) throw error;
  },

  // 申请
  async listRequests(cid) {
    const { data, error } = await sb.from('requests').select('*')
      .eq('couple_id', cid).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },
  async addRequest(cid, body) {
    const u = await this.user();
    const { error } = await sb.from('requests').insert({ couple_id: cid, author: u.id, body });
    if (error) throw error;
  },
  async respondRequest(id, ok, reason = '') {
    const { error } = await sb.from('requests')
      .update({ status: ok ? 'ok' : 'no', reason }).eq('id', id);
    if (error) throw error;
  },
  async finishRequest(id) {
    const { error } = await sb.from('requests').update({ status: 'done' }).eq('id', id);
    if (error) throw error;
  },

  // 实时同步：对方有变化时，自动调用 onChange
  subscribe(cid, onChange) {
    const ch = sb.channel('room-' + cid);
    ['notes', 'todos', 'requests'].forEach(table =>
      ch.on('postgres_changes',
        { event: '*', schema: 'public', table, filter: `couple_id=eq.${cid}` },
        onChange));
    return ch.subscribe();
  }
};
