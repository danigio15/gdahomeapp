package com.gdahome.gdahome.rete

import android.app.Activity
import io.flutter.plugin.common.BinaryMessenger

/*
 * Sul telefono nessun custode: se l'app si ferma, chi la tiene in mano la
 * chiude e la riapre. L'altra faccia, quella del pannello, sta in `src/muro`.
 */
object IlCustode {
    @Suppress("UNUSED_PARAMETER")
    fun collega(messenger: BinaryMessenger, activity: Activity) {}

    @Suppress("UNUSED_PARAMETER")
    fun davanti(si: Boolean) {}

    fun scollega() {}
}
