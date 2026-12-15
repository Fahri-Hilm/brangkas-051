--[[
  BRANGKAS 051 Scanner — MoonLoader (SA-MP, Averon Roleplay)
  Baca-saja: meng-hook dialog yang SUDAH ditampilkan server (Lemari Badside,
  Holster Family, Badside Money Vault, Logs Brankas), mengakumulasi halaman,
  lalu mengirim JSON ke website Brangkas 051. Dengan auto_send=1 scan
  lengkap terkirim otomatis; website menerapkan otomatis hanya bila
  kunci API diaktifkan auto-apply dan semua pengaman lulus.

  TIDAK mengirim perintah/keypress otomatis ke server. Kamu yang membuka
  dialog dan berpindah halaman manual; script hanya membaca teks dialog.

  FOKUS v2: catat SETORAN in-game langsung ke website.
  Command:
    /051 setor material 200   lapor setoran Material (kuota 200/minggu)
    /051 setor marjun 100     lapor setoran Daun Kanabis (kuota 100)
    /051 setor uang 25000     lapor setoran Uang IC (kuota $25.000)
    /051 setor deja material 250   nama depan/belakang saja cukup
    Logs Brankas SIMPAN Material/Marjun/Kas otomatis jadi calon
    setoran pending di website (dedupe, bendahara approve).
    /051            ringkasan hasil scan (jendela ImGui bila mimgui ada)
    /051 kirim      kirim ke website (HTTPS) / simpan JSON bila gagal
    /051 reset      kosongkan hasil scan
    /051 simpan     simpan JSON ke moonloader/config/brangkas051-scan.json
    /051 debug      nyala/mati catat judul+isi dialog ke config/brangkas051-debug.log

  /scan juga bisa dipakai dengan subcommand yang sama. Alias lama
  /scan051, /scan051kirim, /scan051reset, dan /scan051simpan tetap jalan.

  Config: moonloader/config/brangkas051.ini
    api_url=https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest
    api_key=<isi dari dashboard>        (buat di dashboard website > Scan Brangkas)
    scanner_name=Jack_North (nama IC kamu)
    auto_send=1             (1=kirim otomatis saat scan lengkap, 0=manual)
]]

script_name("Brangkas051 Setoran")
script_author("051")
script_version("2.0.0")

local config = {
  api_url = "https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest",
  api_key = "",
  scanner_name = "",
  member_name = "", -- nama IC untuk /051 setor (kosong = scanner_name)
  auto_send = "1",
}

local scan = nil
local function resetScan()
  scan = {
    items = {},      -- name -> quantity
    weapons = {},    -- list {name, ammo} per slot
    money = { clean = nil, dirty = nil },
    logs = {},       -- list, dedupe by key
    logKeys = {},
    pages = {},
    lemariPages = {},   -- nomor halaman lemari yang sudah terbaca
    lemariPageTotal = nil,
    holsterSeen = false,
    moneySeen = false,
    autoSent = false,   -- auto-send hanya sekali per sesi scan
    sending = false,
    dialogToken = 0,    -- token jeda auto-send; dialog baru mereset jeda
    sessionId = nil, -- stabil selama sesi scan; retry tidak membuat data dobel
  }
end
resetScan()

local function chat(msg)
  sampAddChatMessage("{E32935}[051 Scan]{FFFFFF} " .. msg, -1)
end

local debugMode = false
local function debugLog(title, text)
  local file = io.open(getWorkingDirectory() .. "\\config\\brangkas051-debug.log", "a")
  if not file then return end
  file:write("=== DIALOG: " .. title .. " ===\n" .. text .. "\n\n")
  file:close()
end

local function stripColors(text)
  return (text:gsub("{%x%x%x%x%x%x}", ""))
end

local function parseAmount(raw)
  return tonumber((raw:gsub("[^%d%-]", ""))) or 0
end

local function splitLines(text)
  local lines = {}
  for line in (text .. "\n"):gmatch("(.-)\r?\n") do
    line = line:match("^%s*(.-)%s*$")
    if line ~= "" then lines[#lines + 1] = line end
  end
  return lines
end

-- "Lemari Badside: Page 1 of 2" — Nama Item <tab> Jumlah
local function parseLemari(text)
  local count = 0
  for _, line in ipairs(splitLines(text)) do
    if not line:lower():find("nama item") and not line:find("Selanjutnya")
      and not line:find("Sebelumnya") then
      local cleaned = line:gsub("%(([%d%.,]+)%)$", " %1"):gsub("([%d%.,]+)x$", "%1")
      local name, qty = cleaned:match("^(.+)[\t ]+([%d%.,]+)$")
      if name then
        scan.items[name:match("^%s*(.-)%s*$")] = parseAmount(qty)
        count = count + 1
      end
    end
  end
  return count
end

-- "Holster Family" — # <tab> Weapon <tab> Ammo (slot Kosong dilewati).
-- Halaman yang sama dibuka ulang mengganti daftar senjata, bukan menumpuk.
local function parseHolster(text)
  local weapons = {}
  for _, line in ipairs(splitLines(text)) do
    local cleaned = line:gsub("%(([%d%.,]+)%)$", " %1"):gsub("([%d%.,]+)x$", "%1")
    local name, ammo = cleaned:match("^%d+[\t ]+(.+)[\t ]+([%d%.,]+)$")
    if name then
      name = name:match("^%s*(.-)%s*$")
      if name:lower() ~= "kosong" then
        weapons[#weapons + 1] = { name = name, ammo = parseAmount(ammo) }
      end
    end
  end
  if #weapons > 0 then scan.weapons = weapons end
  return #weapons
end

-- "Badside Money Vault" — $ pertama uang bersih, $ kedua uang kotor.
local function parseMoneyVault(text)
  local amounts = {}
  for amount in text:gmatch("%$([%d%.,]+)") do
    amounts[#amounts + 1] = parseAmount(amount)
  end
  if amounts[1] ~= nil then scan.money.clean = amounts[1] end
  if amounts[2] ~= nil then scan.money.dirty = amounts[2] end
  return #amounts
end

-- "Logs Brankas (1/11)" — Waktu Anggota +/- SIMPAN|AMBIL [Kategori] Detail
local function parseLogs(text)
  local count = 0
  for _, line in ipairs(splitLines(text)) do
    local time, member, action, rest =
      line:match("^(%d%d%d%d%-%d%d%-%d%d %d%d:%d%d)[\t ]+(%S+)[\t ]+[+-]?%s*(SIMPAN|AMBIL)[\t ]+(.+)$")
    if time then
      local category, detail = rest:match("^%[([^%]]+)%]%s*(.+)$")
      if not detail then detail = rest end
      local key = time .. "|" .. member .. "|" .. action .. "|" .. detail
      if not scan.logKeys[key] then
        scan.logKeys[key] = true
        scan.logs[#scan.logs + 1] = {
          time = time, member = member, action = action,
          category = category, detail = detail,
        }
        count = count + 1
      end
    end
  end
  return count
end

local sendScan -- forward declaration (didefinisikan di bagian kirim)
local reportLogDeposits -- forward declaration (setoran v2)

local function isComplete()
  local lemariOk = false
  if scan.lemariPageTotal then
    lemariOk = true
    for page = 1, scan.lemariPageTotal do
      if not scan.lemariPages[page] then lemariOk = false end
    end
  else
    for _ in pairs(scan.lemariPages) do lemariOk = true end
  end
  return lemariOk and scan.holsterSeen and scan.moneySeen
end

-- Auto-send dengan jeda 8 detik tanpa dialog baru, supaya kamu sempat
-- membuka Logs Brankas (opsional) setelah bagian wajib lengkap.
local function maybeAutoSend()
  scan.dialogToken = scan.dialogToken + 1
  if config.auto_send ~= "1" or scan.autoSent or scan.sending then return end
  if not isComplete() then return end
  local token = scan.dialogToken
  chat("Scan lengkap. Auto-kirim dalam 8 detik (buka Logs sekarang bila mau ikut; "
    .. "/051 reset untuk batal).")
  lua_thread.create(function()
    wait(8000)
    if scan.dialogToken == token and not scan.autoSent and not scan.sending
      and isComplete() then
      scan.autoSent = true
      sendScan()
    end
  end)
end

local function handleShowDialog(dialogId, style, title, button1, button2, text)
  local cleanTitle = stripColors(title or "")
  local cleanText = stripColors(text or "")
  local lower = cleanTitle:lower()

  if debugMode then
    chat("DEBUG dialog: " .. cleanTitle)
    debugLog(cleanTitle, cleanText)
  end

  if lower:find("lemari badside") or (lower:find("lemari") and lower:find("page")) then
    local n = parseLemari(cleanText)
    scan.pages[cleanTitle] = true
    local page, total = cleanTitle:match("[Pp]age%s*(%d+)%s*of%s*(%d+)")
    if page then
      scan.lemariPages[tonumber(page)] = true
      scan.lemariPageTotal = tonumber(total)
    else
      scan.lemariPages[1] = true
    end
    chat(("Lemari terbaca: %d item (%s). Lanjut halaman berikutnya bila ada."):format(n, cleanTitle))
  elseif lower:find("holster family") or lower:find("weapon brankas") then
    local n = parseHolster(cleanText)
    scan.pages[cleanTitle] = true
    scan.holsterSeen = true
    chat(("Holster terbaca: %d senjata."):format(n))
  elseif lower:find("money vault") or lower:find("saldo") then
    parseMoneyVault(cleanText)
    scan.pages[cleanTitle] = true
    scan.moneySeen = true
    chat(("Saldo terbaca: bersih $%s, kotor $%s."):format(
      tostring(scan.money.clean or "-"), tostring(scan.money.dirty or "-")))
  elseif lower:find("logs brankas") or lower:find("log brankas") then
    local n = parseLogs(cleanText)
    scan.pages[cleanTitle] = true
    chat(("Log terbaca: +%d baris baru (total %d)."):format(n, #scan.logs))
    reportLogDeposits()
  end
  maybeAutoSend()
end

-- MoonLoader tidak memanggil onShowDialog global secara otomatis.
-- Hook dialog SA-MP harus didaftarkan lewat library samp.events
-- (folder moonloader/lib/samp/). Tanpa library ini dialog tidak terbaca.
local sampevOk, sampev = pcall(require, "samp.events")
if not sampevOk then
  sampevOk, sampev = pcall(require, "lib.samp.events")
end
if sampevOk and type(sampev) == "table" then
  sampev.onShowDialog = handleShowDialog
end
-- Fallback untuk loader yang memang memanggil callback global.
onShowDialog = handleShowDialog

-- ---------- config ----------
local function configPath()
  return getWorkingDirectory() .. "\\config\\brangkas051.ini"
end

local function loadConfig()
  local file = io.open(configPath(), "r")
  if not file then return false end
  for line in file:lines() do
    local key, value = line:match("^%s*([%w_]+)%s*=%s*(.-)%s*$")
    if key and config[key] ~= nil then config[key] = value end
  end
  file:close()
  return true
end

-- ---------- JSON ----------
local function jsonEscape(s)
  return (tostring(s):gsub('[%z\1-\31\\"]', function(c)
    if c == '"' then return '\\"' end
    if c == "\\" then return "\\\\" end
    return string.format("\\u%04x", c:byte())
  end))
end

local function buildPayload()
  local items = {}
  for name, qty in pairs(scan.items) do
    items[#items + 1] = ('{"name":"%s","quantity":%d}'):format(jsonEscape(name), qty)
  end
  table.sort(items)
  local weapons = {}
  for _, w in ipairs(scan.weapons) do
    weapons[#weapons + 1] = ('{"name":"%s","ammo":%d}'):format(jsonEscape(w.name), w.ammo)
  end
  local logs = {}
  for _, log in ipairs(scan.logs) do
    logs[#logs + 1] = ('{"time":"%s","member":"%s","action":"%s","category":%s,"detail":"%s"}')
      :format(jsonEscape(log.time), jsonEscape(log.member), log.action,
        log.category and ('"' .. jsonEscape(log.category) .. '"') or "null",
        jsonEscape(log.detail))
  end
  local money = {}
  if scan.money.clean ~= nil then money[#money + 1] = '"clean":' .. scan.money.clean end
  if scan.money.dirty ~= nil then money[#money + 1] = '"dirty":' .. scan.money.dirty end

  local scanner = config.scanner_name
  if scanner == "" then
    local _, name = sampGetPlayerIdByCharHandle(PLAYER_PED)
    scanner = name or "unknown"
  end

  if not scan.sessionId then
    scan.sessionId = ("scan-%d-%d"):format(os.time(), math.random(100000, 999999))
  end
  return ('{"clientScanId":"%s","source":"moonloader","scannerName":"%s",'
    .. '"complete":%s,"items":[%s],"weapons":[%s],"money":{%s},"logs":[%s]}')
    :format(scan.sessionId, jsonEscape(scanner), isComplete() and "true" or "false",
      table.concat(items, ","), table.concat(weapons, ","),
      table.concat(money, ","), table.concat(logs, ","))
end

local function saveJsonFile(payload)
  local path = getWorkingDirectory() .. "\\config\\brangkas051-scan.json"
  local file = io.open(path, "w")
  if not file then return nil end
  file:write(payload)
  file:close()
  return path
end

local function summaryLines()
  local itemCount = 0
  for _ in pairs(scan.items) do itemCount = itemCount + 1 end
  return {
    ("Item lemari: %d jenis"):format(itemCount),
    ("Senjata: %d slot"):format(#scan.weapons),
    ("Uang bersih: %s | kotor: %s"):format(
      scan.money.clean and ("$" .. scan.money.clean) or "-",
      scan.money.dirty and ("$" .. scan.money.dirty) or "-"),
    ("Log brangkas: %d baris"):format(#scan.logs),
    ("Status: %s"):format(isComplete() and "LENGKAP" or "belum lengkap"),
  }
end

-- ---------- ImGui (opsional) ----------
local imguiOk, imgui = pcall(require, "mimgui")
local showWindow = imguiOk and imgui.new.bool(false) or nil

if imguiOk then
  imgui.OnFrame(function() return showWindow[0] end, function()
    imgui.SetNextWindowSize(imgui.ImVec2(420, 0), imgui.Cond.FirstUseEver)
    if imgui.Begin("BRANGKAS 051 - Hasil Scan", showWindow) then
      for _, line in ipairs(summaryLines()) do imgui.Text(line) end
      imgui.Separator()
      local names = {}
      for name in pairs(scan.items) do names[#names + 1] = name end
      table.sort(names)
      for _, name in ipairs(names) do
        imgui.Text(("%s: %d"):format(name, scan.items[name]))
      end
      for _, w in ipairs(scan.weapons) do
        imgui.Text(("%s: %d ammo"):format(w.name, w.ammo))
      end
      imgui.Separator()
      imgui.Text("Kirim dengan /051 kirim")
    end
    imgui.End()
  end)
end

-- ---------- kirim ----------
sendScan = function()
  local payload = buildPayload()
  if config.api_key == "" then
    local path = saveJsonFile(payload)
    chat("API key belum diisi di config. JSON disimpan ke " .. tostring(path)
      .. " - import manual di dashboard website > Scan Brangkas.")
    return
  end

  local requestsOk, requests = pcall(require, "requests")
  if not requestsOk then
    local path = saveJsonFile(payload)
    chat("Library 'requests' tidak ada. JSON disimpan ke " .. tostring(path)
      .. " - import manual di dashboard, atau install lua-requests.")
    return
  end

  scan.sending = true
  lua_thread.create(function()
    local ok, response = pcall(function()
      return requests.post(config.api_url, {
        headers = {
          ["Content-Type"] = "application/json",
          ["Authorization"] = "Bearer " .. config.api_key,
        },
        data = payload,
      })
    end)
    scan.sending = false
    if ok and response and (response.status_code == 200 or response.status_code == 201) then
      local body = response.text or response.content or ""
      local message = body:match('"message"%s*:%s*"(.-)"')
      if message then
        message = message:gsub("\\u(%x%x%x%x)", function(hex)
          return string.char(tonumber(hex, 16) % 256)
        end):gsub('\\"', '"'):gsub("\\\\", "\\")
        chat(message)
      elseif body:find('"autoApplied"%s*:%s*true') then
        chat("Scan otomatis diterapkan ke website.")
      else
        chat("Scan terkirim. Cek dashboard > Scan Brangkas.")
      end
      resetScan()
    else
      scan.autoSent = false -- boleh coba lagi manual /051 kirim
      local path = saveJsonFile(payload)
      local code = ok and response and response.status_code or "network error"
      chat(("Kirim gagal (%s). JSON disimpan ke %s untuk import manual.")
        :format(tostring(code), tostring(path)))
    end
  end)
end

-- ---------- setoran v2 ----------
local sentLogKeys = {} -- dedupe laporan Logs SIMPAN per sesi game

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

-- Kirim satu laporan setoran ke website (antrean bendahara).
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

-- /051 setor material 200 [Nama_Member]
local function setorCommand(params)
  -- Dua format: /051 setor deja material 250  ATAU  /051 setor material 250
  -- Nama cukup nama depan/belakang, website mencocokkan ke daftar member.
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
    chat("Nama member kosong. Isi member_name di config atau: /051 setor material 200 Nama_Member")
    return
  end
  local clientId = ("cmd-%d-%d"):format(os.time(), math.random(100000, 999999))
  sendContribution(memberName, method, quantity, "command", clientId,
    ("setor %s %d via command"):format(alias:lower(), quantity))
end

-- Logs Brankas SIMPAN Material/Marjun/Kas = calon setoran otomatis.
reportLogDeposits = function()
  for _, log in ipairs(scan.logs) do
    if log.action == "SIMPAN" then
      local text = ((log.category or "") .. " " .. log.detail):lower()
      local method = nil
      if not text:find("dirty") and not text:find("kotor") then
        if text:find("material") then method = "MATERIAL"
        elseif text:find("marjun") or text:find("daun") or text:find("ganja")
          or text:find("kanabis") then method = "DAUN_KANABIS"
        elseif text:find("kas") or text:find("uang") or text:find("cash")
          or text:find("saldo") then method = "UANG_IC" end
      end
      local qtyRaw = log.detail:match("([%d][%d%.,]*)%s*x?%s*$")
        or log.detail:match("%$?%s*([%d][%d%.,]*)")
      local quantity = qtyRaw and parseAmount(qtyRaw) or 0
      local key = log.time .. "|" .. log.member .. "|" .. log.detail
      if method and quantity > 0 and not sentLogKeys[key] then
        sentLogKeys[key] = true
        sendContribution(log.member, method, quantity, "logs",
          "log-" .. key, log.detail)
      end
    end
  end
end


function main()
  math.randomseed(os.time())
  loadConfig()
  while not isSampAvailable() do wait(100) end

  local function showSummary()
    if imguiOk then
      showWindow[0] = not showWindow[0]
    else
      for _, line in ipairs(summaryLines()) do chat(line) end
    end
  end

  local function saveScan()
    local path = saveJsonFile(buildPayload())
    chat("JSON disimpan ke " .. tostring(path))
  end

  local function clearScan()
    resetScan()
    chat("Hasil scan dikosongkan.")
  end

  -- Command utama yang simpel: /051 [kirim|simpan|reset]
  local function scannerCommand(params)
    local action = (params or ""):match("^%s*(%S*)"):lower()
    if action == "setor" then
      setorCommand(params)
    elseif action == "" then
      showSummary()
    elseif action == "kirim" then
      sendScan()
    elseif action == "simpan" then
      saveScan()
    elseif action == "reset" then
      clearScan()
    elseif action == "debug" then
      debugMode = not debugMode
      chat(debugMode
        and "Debug ON. Buka dialognya, lalu kirim file moonloader/config/brangkas051-debug.log"
        or "Debug OFF.")
    else
      chat("Pakai: /051 setor material 200 | /051 setor marjun 100 | /051 setor uang 25000 | /051 kirim")
    end
  end
  sampRegisterChatCommand("051", scannerCommand)
  sampRegisterChatCommand("scan", scannerCommand)

  -- Alias lama tetap jalan.
  sampRegisterChatCommand("scan051", showSummary)
  sampRegisterChatCommand("scan051kirim", sendScan)
  sampRegisterChatCommand("scan051simpan", saveScan)
  sampRegisterChatCommand("scan051reset", clearScan)

  if not sampevOk then
    chat("PERINGATAN: library samp.events tidak ditemukan. Dialog TIDAK akan terbaca. "
      .. "Install folder samp ke moonloader/lib/samp/ lalu restart game.")
  end
  chat("Setoran 051 siap. /051 setor material 200 | marjun 100 | uang 25000. "
    .. "Logs Brankas SIMPAN otomatis jadi calon setoran. Scan kas: /051 kirim")
  wait(-1)
end
