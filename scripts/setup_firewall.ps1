# SAHAAS Road Safety Edition — One-Time Windows Defender Firewall Setup
# Removes any explicit Block rules on node.exe (which override port Allow rules)
# and allows Node.js, Expo Metro (TCP 8081), and SoteAI ML Backend (TCP 8000) across all profiles.

Get-NetFirewallApplicationFilter -Program '*node.exe*' -ErrorAction SilentlyContinue |
  Get-NetFirewallRule -ErrorAction SilentlyContinue |
  Where-Object { $_.Action -eq 'Block' } |
  Disable-NetFirewallRule -ErrorAction SilentlyContinue

netsh advfirewall firewall delete rule name="SAHAAS_Expo_8081" | Out-Null
netsh advfirewall firewall delete rule name="SAHAAS_SoteAI_8000" | Out-Null
netsh advfirewall firewall delete rule name="SAHAAS_Node_Allow_v2" | Out-Null

netsh advfirewall firewall add rule name="SAHAAS_Expo_8081" dir=in action=allow protocol=TCP localport=8081 profile=any | Out-Null
netsh advfirewall firewall add rule name="SAHAAS_SoteAI_8000" dir=in action=allow protocol=TCP localport=8000 profile=any | Out-Null

$nodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $nodeExe -and (Test-Path "C:\Program Files\nodejs\node.exe")) {
  $nodeExe = "C:\Program Files\nodejs\node.exe"
}
if ($nodeExe) {
  netsh advfirewall firewall add rule name="SAHAAS_Node_Allow_v2" dir=in action=allow program="$nodeExe" profile=any | Out-Null
}
