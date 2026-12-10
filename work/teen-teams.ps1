param([string]$Source)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead($Source)
function Read-Part($path) {
    $reader=[IO.StreamReader]::new($zip.GetEntry($path).Open())
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}
try {
    [xml]$shared=Read-Part 'xl/sharedStrings.xml'
    $strings=@($shared.SelectNodes("//*[local-name()='si']") | ForEach-Object { ($_.SelectNodes(".//*[local-name()='t']") | ForEach-Object InnerText) -join '' })
    [xml]$sheet=Read-Part 'xl/worksheets/sheet2.xml'
    [xml]$drawing=Read-Part 'xl/drawings/drawing2.xml'
    [xml]$relations=Read-Part 'xl/drawings/_rels/drawing2.xml.rels'
    $anchors=@{}
    foreach($anchor in $drawing.DocumentElement.ChildNodes) {
        $from=$anchor.SelectSingleNode("./*[local-name()='from']")
        $blip=$anchor.SelectSingleNode(".//*[local-name()='blip']")
        if($from -and [int]$from.col -eq 8 -and $blip) {
            $ref=$blip.GetAttribute('embed','http://schemas.openxmlformats.org/officeDocument/2006/relationships')
            $anchors[([int]$from.row+1)]=$relations.SelectSingleNode("//*[local-name()='Relationship' and @Id='$ref']").Target
        }
    }
    $date=[datetime]'2026-12-09'
    $dest=(New-Item -ItemType Directory -Force -Path 'outputs/westroops/assets/board-remaja').FullName
    $members=@(foreach($row in $sheet.SelectNodes("//*[local-name()='row']")) {
        if([int]$row.r -lt 5){continue}
        $fields=@{}
        foreach($cell in $row.SelectNodes("./*[local-name()='c' and *[local-name()='v']]")){
            if($cell.r -notmatch '^([ABCDJ])\d+$'){continue}
            $col=$Matches[1]
            $v=$cell.SelectSingleNode("./*[local-name()='v']").InnerText
            $fields[$col]=if($cell.t -eq 's'){$strings[[int]$v]}else{$v}
        }
        if(-not $fields.A){continue}
        $photoPath=$null
        $photo=$anchors[[int]$row.r]
        if($photo){
            $extension=[IO.Path]::GetExtension($photo)
            $name=($fields.A.ToLowerInvariant() -replace '[^a-z0-9]+','-').Trim('-')+$extension
            $entry=$zip.GetEntry('xl/'+$photo.Substring(3))
            if(-not $entry){throw "Photo reference could not be read for row $($row.r)"}
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $dest $name),$true)
            $photoPath="./assets/board-remaja/$name"
        }
        $birth=[datetime]::MinValue
        $serial=0.0
        $age=$null
        if([double]::TryParse($fields.J,[Globalization.NumberStyles]::Float,[cultureinfo]::InvariantCulture,[ref]$serial) -and $serial -gt 20000 -and $serial -lt $date.ToOADate()) {
            $birth=[datetime]::FromOADate($serial)
        } elseif($fields.J) {
            foreach($pattern in @('yyyy-MM-dd','dd/MM/yyyy','d/M/yyyy','dd-MM-yyyy','d-M-yyyy')){
                if([datetime]::TryParseExact($fields.J,$pattern,[cultureinfo]::InvariantCulture,[Globalization.DateTimeStyles]::None,[ref]$birth)){break}
            }
        }
        if($birth -gt [datetime]'1900-01-01'){
            $age=$date.Year-$birth.Year
            if($birth.AddYears($age) -gt $date){$age--}
        }
        [ordered]@{nama=$fields.A; namaLengkap=$fields.B; jabatan=$fields.C; fokus=$fields.D; umur=$age; foto=$photoPath}
    })
    ConvertTo-Json -InputObject $members -Depth 3
} finally { $zip.Dispose() }
