# Filtre jq : alertes CrowdSec (cscli alerts list -o json) -> format "ips" de map-3d.html
# Lecture seule. Voir README, section 3.5.
[ .[] | select(.source.scope == "Ip" and .source.latitude != null and .source.longitude != null) ]
| group_by(.source.value)
| map({
    ip:     .[0].source.value,
    n:      (map(.events_count // 1) | add),
    first:  (map(.start_at) | min),
    last:   (map(.stop_at // .start_at) | max),
    cc:     (.[0].source.cn // "??"),
    lat:    .[0].source.latitude,
    lon:    .[0].source.longitude,
    acc:    50,
    asn:    (.[0].source.as_number | tonumber? // 0),
    as_org: (.[0].source.as_name // "")
  })
| { generated: (now | todate), total: (map(.n) | add // 0), ips: . }
