const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL);

let tableReady = false;
async function ensureTable(){
  if(tableReady) return;
  await sql`CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY, value TEXT)`;
  tableReady = true;
}

module.exports = async (req, res) => {
  try{
    if(!process.env.DATABASE_URL){
      res.status(500).json({error:'DATABASE_URL não configurada nas variáveis de ambiente do projeto na Vercel.'});
      return;
    }
    await ensureTable();

    if(req.method === 'GET'){
      const { key, prefix } = req.query;
      if(key){
        const rows = await sql`SELECT key, value FROM kv_store WHERE key = ${key}`;
        if(rows.length === 0){ res.status(404).json({error:'not found'}); return; }
        res.status(200).json({ key: rows[0].key, value: rows[0].value });
        return;
      }
      if(prefix !== undefined){
        const rows = await sql`SELECT key FROM kv_store WHERE key LIKE ${prefix + '%'}`;
        res.status(200).json({ keys: rows.map(r => r.key) });
        return;
      }
      res.status(400).json({error:'informe key ou prefix'});
      return;
    }

    if(req.method === 'POST'){
      const { key, value } = req.body || {};
      if(!key){ res.status(400).json({error:'campo key é obrigatório'}); return; }
      await sql`INSERT INTO kv_store (key, value) VALUES (${key}, ${value})
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
      res.status(200).json({ key, value });
      return;
    }

    if(req.method === 'DELETE'){
      const { key } = req.query;
      if(!key){ res.status(400).json({error:'informe key'}); return; }
      await sql`DELETE FROM kv_store WHERE key = ${key}`;
      res.status(200).json({ key, deleted:true });
      return;
    }

    res.status(405).json({error:'método não suportado'});
  }catch(e){
    console.error(e);
    res.status(500).json({error: String((e && e.message) || e)});
  }
};
