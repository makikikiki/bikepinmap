// 重複フレンドを削除するクリーンアップスクリプト
// このコードをブラウザのコンソールで実行してください

import { db } from "./firebase";
import { collection, query, where, getDocs, deleteDoc, doc, updateDoc, getDoc, increment } from "firebase/firestore";

async function cleanupDuplicateFriends(userId) {
  try {
    console.log("🔄 重複フレンドのクリーンアップを開始...");

    // 自分のフレンド一覧を取得
    const friendsQuery = query(
      collection(db, "friends"),
      where("userId", "==", userId)
    );
    const friendsSnapshot = await getDocs(friendsQuery);

    // friendIdごとにグループ化
    const friendsMap = new Map();
    friendsSnapshot.docs.forEach((doc) => {
      const data = doc.data();
      const friendId = data.friendId;

      if (!friendsMap.has(friendId)) {
        friendsMap.set(friendId, []);
      }
      friendsMap.set(friendId, [...friendsMap.get(friendId), { id: doc.id, ...data }]);
    });

    // 重複を削除
    let deletedCount = 0;
    for (const [friendId, friends] of friendsMap.entries()) {
      if (friends.length > 1) {
        console.log(`⚠️ 重複発見: ${friendId} (${friends.length}件)`);

        // 最初の1件を残して、残りを削除
        for (let i = 1; i < friends.length; i++) {
          await deleteDoc(doc(db, "friends", friends[i].id));
          deletedCount++;
          console.log(`  ✓ 削除: ${friends[i].id}`);
        }
      }
    }

    // friendCountを正しい値に修正
    const correctFriendCount = friendsMap.size;
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      friendCount: correctFriendCount,
    });

    console.log(`✅ クリーンアップ完了！`);
    console.log(`   - 削除した重複: ${deletedCount}件`);
    console.log(`   - 正しいフレンド数: ${correctFriendCount}人`);

    return { deletedCount, correctFriendCount };
  } catch (error) {
    console.error("❌ クリーンアップエラー:", error);
    throw error;
  }
}

// 使い方:
// 1. ブラウザの開発者ツール（F12）を開く
// 2. Consoleタブを開く
// 3. 以下のコマンドを実行:
//    cleanupDuplicateFriends("あなたのUserID").then(() => console.log("完了"));

export default cleanupDuplicateFriends;