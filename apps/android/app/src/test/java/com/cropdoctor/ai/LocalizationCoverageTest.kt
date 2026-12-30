package com.cropdoctor.ai

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

class LocalizationCoverageTest {
    private fun extractKeys(path: String): Set<String> {
        val file = File(path)
        assertTrue("Missing strings.xml: ${file.absolutePath}", file.isFile)
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file)
        val nodes = doc.getElementsByTagName("string")
        val keys = mutableSetOf<String>()
        for (i in 0 until nodes.length) {
            val name = nodes.item(i).attributes?.getNamedItem("name")?.nodeValue
            if (!name.isNullOrBlank()) keys.add(name)
        }
        return keys
    }

    @Test
    fun hindiAndMarathiMatchAllEnglishKeys() {
        val en = extractKeys("src/main/res/values/strings.xml")
        val hi = extractKeys("src/main/res/values-hi/strings.xml")
        val mr = extractKeys("src/main/res/values-mr/strings.xml")

        val missingHi = en - hi
        val missingMr = en - mr
        assertTrue("Missing Hindi keys: $missingHi", missingHi.isEmpty())
        assertTrue("Missing Marathi keys: $missingMr", missingMr.isEmpty())
    }
}
