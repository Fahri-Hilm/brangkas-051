--[[
  BRANGKAS 051 Scanner — MoonLoader (SA-MP, Averon Roleplay)
  Baca-saja: meng-hook dialog yang SUDAH ditampilkan server (Lemari Badside,
  Holster Family, Badside Money Vault, Logs Brankas), mengakumulasi halaman,
  lalu mengirim JSON ke website Brangkas 051. Dengan auto_send=1 scan
  lengkap terkirim otomatis; website menerapkan otomatis hanya bila
  kunci API diaktifkan auto-apply dan semua pengaman lulus.

  TIDAK mengirim perintah/keypress otomatis ke server. Kamu yang membuka
  dialog dan berpindah halaman manual; script hanya membaca teks dialog.

  Command:
    /scan051        ringkasan hasil scan (jendela ImGui bila mimgui ada)
    /scan051kirim   kirim ke website (HTTPS) / simpan JSON bila gagal
    /scan051reset   kosongkan hasil scan
    /scan051simpan  simpan JSON ke moonloader/config/brangkas051-scan.json

  Config: moonloader/config/brangkas051.ini
    api_url=https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest
    api_key=b051_...        (buat di dashboard website > Scan Brangkas)
    scanner_name=Jack_North (nama IC kamu)
    auto_send=1             (1=kirim otomatis saat scan lengkap, 0=manual)
]]

script_name("Brangkas051 Scanner")
script_author("051")
script_version("1.1.0")

local config = {
  api_url = "https://storage-051-fd7f036af047.herokuapp.com/api/scan/ingest",
  api_key = "",
  scanner_name = "",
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
      local name, qty = line:match("^(.+)[\t ]+([%d%.,]+)$")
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
    local name, ammo = line:match("^%d+[\t ]+(.+)[\t ]+([%d%.,]+)$")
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
    .. "/scan051reset untuk batal).")
  lua_thread.create(function()
    wait(8000)
    if scan.dialogToken == token and not scan.autoSent and not scan.sending
      and isComplete() then
      scan.autoSent = true
      sendScan()
    end
  end)
end

function onShowDialog(dialogId, style, title, button1, button2, text)
  local cleanTitle = stripColors(title or "")
  local cleanText = stripColors(text or "")
  local lower = cleanTitle:lower()

  if lower:find("lemari badside") then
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
  elseif lower:find("money vault") then
    parseMoneyVault(cleanText)
    scan.pages[cleanTitle] = true
    scan.moneySeen = true
    chat(("Saldo terbaca: bersih $%s, kotor $%s."):format(
      tostring(scan.money.clean or "-"), tostring(scan.money.dirty or "-")))
  elseif lower:find("logs brankas") then
    local n = parseLogs(cleanText)
    scan.pages[cleanTitle] = true
    chat(("Log terbaca: +%d baris baru (total %d)."):format(n, #scan.logs))
  end
  maybeAutoSend()
end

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
      imgui.Text("Kirim dengan /scan051kirim")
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
      scan.autoSent = false -- boleh coba lagi manual /scan051kirim
      local path = saveJsonFile(payload)
      local code = ok and response and response.status_code or "network error"
      chat(("Kirim gagal (%s). JSON disimpan ke %s untuk import manual.")
        :format(tostring(code), tostring(path)))
    end
  end)
end

function main()
  math.randomseed(os.time())
  loadConfig()
  while not isSampAvailable() do wait(100) end

  sampRegisterChatCommand("scan051", function()
    if imguiOk then
      showWindow[0] = not showWindow[0]
    else
      for _, line in ipairs(summaryLines()) do chat(line) end
    end
  end)
  sampRegisterChatCommand("scan051kirim", sendScan)
  sampRegisterChatCommand("scan051simpan", function()
    local path = saveJsonFile(buildPayload())
    chat("JSON disimpan ke " .. tostring(path))
  end)
  sampRegisterChatCommand("scan051reset", function()
    resetScan()
    chat("Hasil scan dikosongkan.")
  end)

  chat("Scanner siap. Buka Lemari (semua halaman), Weapon Brankas, Saldo Finansial, "
    .. "Logs Brankas. " .. (config.auto_send == "1"
      and "Scan lengkap terkirim otomatis." or "Kirim manual: /scan051kirim."))
  wait(-1)
end
