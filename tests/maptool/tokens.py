#!/usr/bin/env python3
"""List the maps and tokens in a MapTool campaign file: name, token type, layer, owners.

    python tests/maptool/tokens.py campaign.cmpgn

Handy for checking that a test campaign has the tokens the checks expect (see js/_h.js).
"""
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

z = zipfile.ZipFile(sys.argv[1])
root = ET.fromstring(z.read("content.xml"))
for zone in root.iter("net.rptools.maptool.model.Zone"):
    print("ZONE", zone.findtext("name"), "visible=" + str(zone.findtext("isVisible")))
    for tok in zone.iter("net.rptools.maptool.model.Token"):
        name = tok.findtext("name")
        if name is None:
            continue
        ol = tok.find("ownerList")
        owners = [e.text for e in ol.iter("string")] if ol is not None else []
        props = {}
        pm = tok.find("propertyMapCI")
        if pm is not None:
            txt = ET.tostring(pm, encoding="unicode")
            for k in ("Kind", "CrewQuality", "Scale"):
                m = re.search(r"<key>" + k.lower() + r"</key>\s*<value[^>]*>\s*<key>[^<]*</key>\s*<value[^>]*>([^<]*)<", txt, re.S)
                if m:
                    props[k] = m.group(1)
        print("  TOKEN", repr(name), "type=" + str(tok.findtext("propertyType")), "layer=" + str(tok.findtext("layer")),
              "owners=" + str(owners), "ownerType=" + str(tok.findtext("ownerType")), props)
