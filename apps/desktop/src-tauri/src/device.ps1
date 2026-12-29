$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$cpu = @(Get-CimInstance Win32_Processor -Property Name,NumberOfCores,NumberOfLogicalProcessors)
$display = Get-CimInstance Win32_VideoController -Property CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate |
    Where-Object { $_.CurrentHorizontalResolution -gt 0 } | Select-Object -First 1
$drive = $env:BOFF_GAME_DRIVE
if ($drive -match '^[A-Za-z]:$') {
    $disk = Get-Partition -DriveLetter $drive[0] | Get-Disk | Select-Object -First 1
    if ($null -ne $disk) {
        $media = Get-PhysicalDisk | Where-Object { $_.DeviceId -eq $disk.Number } | Select-Object -First 1
    }
}
@{
    cpu = $cpu[0].Name
    cores = ($cpu | Measure-Object NumberOfCores -Sum).Sum
    threads = ($cpu | Measure-Object NumberOfLogicalProcessors -Sum).Sum
    width = $display.CurrentHorizontalResolution
    height = $display.CurrentVerticalResolution
    hz = $display.CurrentRefreshRate
    disk = if ($media.MediaType -in 'SSD','HDD','SCM') { [string]$media.MediaType }
} | ConvertTo-Json -Compress
