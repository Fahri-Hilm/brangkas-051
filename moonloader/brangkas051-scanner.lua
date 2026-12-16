--[[
  BRANGKAS 051 Setoran — MoonLoader (SA-MP, Averon Roleplay) v3

  HANYA catat setoran. Scan inventory/holster/money vault sudah
  dihapus — isi brangkas cukup SS OG di Discord.

  Command:
    /051 setor material 200        setoran Material (kuota 200/minggu)
    /051 setor marjun 100          setoran Daun Kanabis (kuota 100)
    /051 setor uang 25000          setoran Uang IC (kuota $25.000)
    /051 setor deja material 250   nama depan/belakang saja cukup,
                                   website cocokkan ke daftar member
    /051                           bantuan
    /051 debug                     catat dialog Logs ke file debug

  Otomatis: buka dialog Logs Brankas — baris SIMPAN Material/Marjun/Kas
  jadi calon setoran pending di website (dedupe). Bendahara approve
  di dashboard > Setoran; kelebihan item jadi kredit auto-lunas
  minggu depan, uang IC masuk kas.

  Baca-saja: tidak mengirim perintah/keypress otomatis ke server.

  Config: moonloader/config/brangkas051.ini
    api_url=https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest
    api_key=<dari dashboard website > Scan Brangkas > buat kunci>
    scanner_name=Nama_IC_Kamu
    member_name=Nama_IC_Kamu
]]

script_name("Brangkas051 Setoran")
script_author("051")
script_version("3.0.0")

local config = {
  api_url = "https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest",
  api_key = "",
  scanner_name = "",
  member_name = "",
}

local function chat(msg)
  sampAddChatMessage("{E32935}[051 Setoran]{FFFFFF} " .. msg, -1)
end

local debugMode = false

local function stripColors(text)
  return (text:gsub("{%x%x%x%x%x%x}", ""))
end

local function parseAmount(raw)
  return tonumber((raw:gsub("[^%d%-]", ""))) or 0
end

local function jsonEscape(s)
  return (tostring(s):gsub('[%z\1-\31\\"]', function(c)
    if c == '"' then return '\\"' end
    if c == "\\" then return "\\\\" end
    return string.format("\\u%04x", c:byte())
  end))
end

-- ---------- config ----------
local function loadConfig()
  local file = io.open(getWorkingDirectory() .. "\\config\\brangkas051.ini", "r")
  if not file then return false end
  for line in file:lines() do
    local key, value = line:match("^%s*([%w_]+)%s*=%s*(.-)%s*$")
    if key and config[key] ~= nil then config[key] = value end
  end
  file:close()
  return true
end

-- ---------- kirim setoran ----------
local function contributionUrl()
  return (config.api_url:gsub("/ingest$", "/contribution"))
end

local function myMemberName()
  if config.member_name ~= "" then return config.member_name end
  if config.scanner_name ~= "" then return config.scanner_name end
  local _, name = sampGetPlayerIdByCharHandle(PLAYER_PED)
  return name or ""
end

local METHOD_ALIAS = {
  material = "MATERIAL", mat = "MATERIAL",
  marjun = "DAUN_KANABIS", daun = "DAUN_KANABIS",
  ganja = "DAUN_KANABIS", kanabis = "DAUN_KANABIS",
  uang = "UANG_IC", kas = "UANG_IC", duit = "UANG_IC", ic = "UANG_IC",
}

local function sendContribution(memberName, method, quantity, source, clientId, detail)
  if config.api_key == "" then
    chat("API key belum diisi di config/brangkas051.ini - setoran tidak terkirim.")
    return
  end
  local requestsOk, requests = pcall(require, "requests")
  if not requestsOk then
    chat("Library 'requests' tidak ada - setoran tidak terkirim.")
    return
  end
  local payload = ('{"memberName":"%s","method":"%s","quantity":%d,"source":"%s",'
    .. '"clientId":"%s","detail":"%s"}'):format(
    jsonEscape(memberName), method, quantity, source,
    jsonEscape(clientId), jsonEscape(detail or ""))
  lua_thread.create(function()
    local ok, response = pcall(function()
      return requests.post(contributionUrl(), {
        headers = {
          ["Content-Type"] = "application/json",
          ["Authorization"] = "Bearer " .. config.api_key,
        },
        data = payload,
      })
    end)
    local body = ok and response and (response.text or response.content or "") or ""
    local message = body:match('"message"%s*:%s*"(.-)"')
      or body:match('"error"%s*:%s*"(.-)"')
    if message then
      chat((message:gsub("\\u(%x%x%x%x)", function(hex)
        return string.char(tonumber(hex, 16) % 256)
      end):gsub('\\"', '"'):gsub("\\\\", "\\")))
    elseif ok and response and (response.status_code == 200 or response.status_code == 201) then
      chat("Setoran terkirim, menunggu approve bendahara.")
    else
      chat("Setoran gagal terkirim (" ..
        tostring(ok and response and response.status_code or "network error") .. ").")
    end
  end)
end

-- /051 setor deja material 250  ATAU  /051 setor material 200
local function setorCommand(params)
  local memberName, alias, qtyRaw =
    (params or ""):match("^%s*setor%s+(%S+)%s+(%S+)%s+([%d%.,]+)%s*$")
  if not (alias and METHOD_ALIAS[alias:lower()]) then
    alias, qtyRaw, memberName =
      (params or ""):match("^%s*setor%s+(%S+)%s+([%d%.,]+)%s*(%S*)")
  end
  local method = alias and METHOD_ALIAS[alias:lower()]
  local quantity = qtyRaw and parseAmount(qtyRaw) or 0
  if not method or quantity <= 0 then
    chat("Pakai: /051 setor deja material 250 | /051 setor material 200 | marjun 100 | uang 25000")
    return
  end
  if not memberName or memberName == "" then memberName = myMemberName() end
  if memberName == "" then
    chat("Nama member kosong. Isi member_name di config atau: /051 setor deja material 250")
    return
  end
  local clientId = ("cmd-%d-%d"):format(os.time(), math.random(100000, 999999))
  sendContribution(memberName, method, quantity, "command", clientId,
    ("setor %s %d via command"):format(alias:lower(), quantity))
end

-- ---------- Logs Brankas: SIMPAN = calon setoran ----------
local sentLogKeys = {}

local function handleLogs(text)
  local sent = 0
  for line in (text .. "\n"):gmatch("(.-)\r?\n") do
    local time, member, action, rest =
      line:match("^(%d%d%d%d%-%d%d%-%d%d %d%d:%d%d)[\t ]+(%S+)[\t ]+[+-]?%s*(SIMPAN|AMBIL)[\t ]+(.+)$")
    if time and action == "SIMPAN" then
      local category, detail = rest:match("^%[([^%]]+)%]%s*(.+)$")
      if not detail then detail = rest end
      local hay = ((category or "") .. " " .. detail):lower()
      local method = nil
      if not hay:find("dirty") and not hay:find("kotor") then
        if hay:find("material") then method = "MATERIAL"
        elseif hay:find("marjun") or hay:find("daun") or hay:find("ganja")
          or hay:find("kanabis") then method = "DAUN_KANABIS"
        elseif hay:find("kas") or hay:find("uang") or hay:find("cash")
          or hay:find("saldo") then method = "UANG_IC" end
      end
      local qtyRaw = detail:match("([%d][%d%.,]*)%s*x?%s*$")
        or detail:match("%$?%s*([%d][%d%.,]*)")
      local quantity = qtyRaw and parseAmount(qtyRaw) or 0
      local key = time .. "|" .. member .. "|" .. detail
      if method and quantity > 0 and not sentLogKeys[key] then
        sentLogKeys[key] = true
        sent = sent + 1
        sendContribution(member, method, quantity, "logs", "log-" .. key, detail)
      end
    end
  end
  if sent > 0 then
    chat(("%d calon setoran dari Logs dikirim ke antrean bendahara."):format(sent))
  end
end

local function handleShowDialog(dialogId, style, title, button1, button2, text)
  local cleanTitle = stripColors(title or "")
  local lower = cleanTitle:lower()
  if debugMode then
    chat("DEBUG dialog: " .. cleanTitle)
    local file = io.open(getWorkingDirectory() .. "\\config\\brangkas051-debug.log", "a")
    if file then
      file:write("=== DIALOG: " .. cleanTitle .. " ===\n"
        .. stripColors(text or "") .. "\n\n")
      file:close()
    end
  end
  if lower:find("logs brankas") or lower:find("log brankas") then
    handleLogs(stripColors(text or ""))
  end
end

-- Hook dialog SA-MP lewat library samp.events (moonloader/lib/samp/).
local sampevOk, sampev = pcall(require, "samp.events")
if not sampevOk then
  sampevOk, sampev = pcall(require, "lib.samp.events")
end
if sampevOk and type(sampev) == "table" then
  sampev.onShowDialog = handleShowDialog
end
onShowDialog = handleShowDialog

function main()
  math.randomseed(os.time())
  loadConfig()
  while not isSampAvailable() do wait(100) end

  sampRegisterChatCommand("051", function(params)
    local action = (params or ""):match("^%s*(%S*)"):lower()
    if action == "setor" then
      setorCommand(params)
    elseif action == "debug" then
      debugMode = not debugMode
      chat(debugMode and "Debug ON." or "Debug OFF.")
    else
      chat("Setor: /051 setor material 200 | marjun 100 | uang 25000")
      chat("Nama lain: /051 setor deja material 250. Logs SIMPAN otomatis jadi calon setoran.")
    end
  end)

  if not sampevOk then
    chat("PERINGATAN: library samp.events tidak ditemukan, Logs tidak terbaca. "
      .. "Command /051 setor tetap bisa. Install folder samp ke moonloader/lib/samp/.")
  end
  chat("Setoran 051 siap. /051 setor material 200 | marjun 100 | uang 25000")
  wait(-1)
end
