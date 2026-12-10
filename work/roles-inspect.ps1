param([Parameter(Mandatory)][string]$Source)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($Source)
function Read-Part([string]$Name) {
    $part = $zip.GetEntry($Name)
    if (-not $part) { return }
    $reader = [IO.StreamReader]::new($part.Open())
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}
function Get-CellValue($Cell) {
    if (-not $Cell) { return '' }
    $value = $Cell.SelectSingleNode("./*[local-name()='v']")
    if ($Cell.t -eq 's') { return $strings[[int]$value.InnerText] }
    if ($Cell.t -eq 'inlineStr') {
        return ($Cell.SelectNodes(".//*[local-name()='t']") | ForEach-Object InnerText) -join ''
    }
    return $value.InnerText
}
try {
    [xml]$shared = Read-Part 'xl/sharedStrings.xml'
    $strings = @($shared.SelectNodes("//*[local-name()='si']") | ForEach-Object {
        ($_.SelectNodes(".//*[local-name()='t']") | ForEach-Object InnerText) -join ''
    })
    [xml]$sheet = Read-Part 'xl/worksheets/sheet1.xml'
    $rows = $sheet.SelectNodes("//*[local-name()='row']")
    foreach ($row in $rows) {
        $cells = $row.SelectNodes("./*[local-name()='c']")
        if ([int]$row.r -ge 4 -and [int]$row.r -le 9) {
            $cells | Where-Object { $_.r -match '^[ABH]\d+$' } | ForEach-Object { "$($_.r): $(Get-CellValue $_)" }
        }
    }
    [xml]$drawing = Read-Part 'xl/drawings/drawing1.xml'
    [xml]$relations = Read-Part 'xl/drawings/_rels/drawing1.xml.rels'
    foreach ($anchor in $drawing.DocumentElement.ChildNodes) {
        $from = $anchor.SelectSingleNode("./*[local-name()='from']")
        $blip = $anchor.SelectSingleNode(".//*[local-name()='blip']")
        if ($from -and $blip) {
            $ref = $blip.GetAttribute('embed', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
            $target = $relations.SelectSingleNode("//*[local-name()='Relationship'][@Id='$ref']").Target
            "Drawing column=$([int]$from.col+1) row=$([int]$from.row+1): $target"
        }
    }
} finally { $zip.Dispose() }
